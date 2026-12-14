#!/usr/bin/env python3
"""Check manuscript citations, bibliography records and explicit submission limits."""

import argparse
import json
import re
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import quote

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'k-dense/skills/citation-management/scripts'))
from _common import parse_bibtex_file

VENUE_ESTIMATES = {
    'nature': (35, 50, 'Nature'),
    'science': (35, 50, 'Science'),
    'cell': (35, 50, 'Cell'),
    'multidisciplinary': (35, 50, 'High-impact Multidisciplinary Journal'),
    'neurips': (30, 45, 'NeurIPS'),
    'icml': (30, 45, 'ICML'),
    'iclr': (30, 45, 'ICLR'),
    'cvpr': (30, 45, 'CVPR'),
    'acl': (30, 45, 'ACL'),
    'ml_cs_conf': (30, 45, 'ML/CS Conference'),
    'review': (40, 65, 'Comprehensive Literature Review'),
    'market_research': (40, 65, 'Market Research Report'),
    'literature_review': (40, 65, 'Literature Review / Market Research'),
    'nejm': (30, 45, 'NEJM'),
    'lancet': (30, 45, 'The Lancet'),
    'jama': (30, 45, 'JAMA'),
    'medical': (30, 45, 'Medical Journal'),
}

REQUIRED = {
    'article': ['author', 'title', 'journal', 'year'],
    'book': ['author', 'title', 'publisher', 'year'],
    'inproceedings': ['author', 'title', 'booktitle', 'year'],
    'incollection': ['author', 'title', 'booktitle', 'publisher', 'year'],
    'phdthesis': ['author', 'title', 'school', 'year'],
    'mastersthesis': ['author', 'title', 'school', 'year'],
    'techreport': ['author', 'title', 'institution', 'year'],
    'misc': ['title', 'year']
}

RECOMMENDED = {
    'article': ['volume', 'pages', 'doi'],
    'book': ['isbn'],
    'inproceedings': ['pages'],
}


def validate_entry(entry, errors, warnings):
    kind, key, fields = entry['type'], entry['key'], entry['fields']

    def issue(code, field, message, severity='high'):
        target = errors if severity == 'high' else warnings
        item = dict(entry=key, type=code, field=field, severity=severity, message=f'Entry {key}: {message}')
        if field in fields:
            item['value'] = fields[field]
        target.append(item)

    for field in REQUIRED.get(kind, []):
        if fields.get(field):
            continue
        if kind == 'book' and field == 'author':
            if fields.get('editor'):
                continue
            field = 'author or editor'
        issue('missing_required_field', field, f'Missing required field "{field}"')
    for field in RECOMMENDED.get(kind, []):
        if not fields.get(field):
            issue('missing_recommended_field', field, f'Missing recommended field "{field}"', 'medium')

    if 'year' in fields:
        year = fields['year']
        if not re.fullmatch(r'\d{4}', year):
            issue('invalid_year', 'year', f'Invalid year format "{year}" (should be 4 digits)')
        elif not 1600 <= int(year) <= 2030:
            issue('suspicious_year', 'year', f'Suspicious year "{year}" (outside reasonable range)', 'medium')
    if 'doi' in fields and not re.fullmatch(r'10\.\d{4,}/\S+', fields['doi']):
        issue('invalid_doi_format', 'doi', f'Invalid DOI format "{fields["doi"]}"', 'medium')
    if re.search(r'\d-\d', fields.get('pages', '')):
        issue('page_range_format', 'pages', 'Page range uses single hyphen, should use -- (en-dash)', 'low')
    if re.search(r';|(?<!\\)&', fields.get('author', '')):
        issue('invalid_author_format', 'author', 'Authors should be separated by " and ", not ";" or "&"')


def verify_doi(doi: str, session) -> tuple[bool | None, dict | None]:
    """Return registration status and available metadata. None means verification failed."""
    import requests

    try:
        time.sleep(0.21)  # Stay below Crossref's public single-record limit.
        crossref_url = f'https://api.crossref.org/works/{quote(doi, safe="")}'
        metadata_response = session.get(crossref_url, timeout=10)

        if metadata_response.status_code == 200:
            data = metadata_response.json()
            message = data.get('message', {})
            if not isinstance(message, dict) or str(message.get('DOI', '')).lower() != doi.lower():
                return None, None

            metadata = {
                'title': (message.get('title') or [''])[0],
                'year': _extract_year_crossref(message),
                'author': ' and '.join(
                    ', '.join(filter(None, [a.get('family'), a.get('given')])) or a.get('name', '')
                    for a in message.get('author', [])
                ),
            }
            return True, metadata

        if metadata_response.status_code == 404:
            datacite_url = f'https://api.datacite.org/dois/{quote(doi, safe="")}'
            datacite_response = session.get(datacite_url, timeout=10)
            if datacite_response.status_code == 200:
                record = datacite_response.json().get('data', {})
                if str(record.get('id', '')).lower() == doi.lower():
                    fields = record.get('attributes') or {}
                    return True, {
                        'title': (fields.get('titles') or [{}])[0].get('title', ''),
                        'year': str(fields.get('publicationYear') or ''),
                        'author': ' and '.join(a.get('name', '') for a in fields.get('creators', [])),
                    }
                return None, None
            if datacite_response.status_code != 404:
                return None, None
            # Publisher bot checks can reject requests even when the DOI resolves.
            resolver = session.get(f'https://doi.org/{quote(doi, safe="/")}',
                                   allow_redirects=False, timeout=10)
            if resolver.status_code == 404:
                return False, None
            if resolver.status_code in (301, 302, 303, 307, 308) and resolver.headers.get('Location'):
                return True, None
            return None, None

        return None, None

    except (requests.exceptions.RequestException, ValueError, TypeError, AttributeError):
        return None, None


def detect_duplicates(entries):
    dois = defaultdict(list)
    keys = Counter()
    titles = {}
    duplicates = []
    for entry in entries:
        key, fields = entry['key'], entry['fields']
        keys[key] += 1
        doi = fields.get('doi', '').strip().casefold()
        if doi:
            dois[doi].append(key)
        title = ' '.join(re.sub(r'[^\w\s]', '', fields.get('title', '').lower()).split())
        if title in titles:
            first = titles[title]
            duplicates.append(dict(type='similar_title', entries=[first, key], severity='medium',
                                   message=f'Possible duplicate: "{first}" and "{key}" have identical titles'))
        elif title:
            titles[title] = key

    for doi, group in dois.items():
        if len(group) > 1:
            duplicates.append(dict(type='duplicate_doi', doi=doi, entries=group, severity='high',
                                   message=f'Duplicate DOI {doi} found in entries: {", ".join(group)}'))
    for key, count in keys.items():
        if count > 1:
            duplicates.append(dict(type='duplicate_key', key=key, count=count, severity='high',
                                   message=f'Citation key "{key}" appears {count} times'))
    return duplicates


def parse_manuscript_citations(filepath: str) -> list[str]:
    root = Path(filepath).resolve()
    if root.suffix.lower() != '.tex':
        text = root.read_text(encoding='utf-8')
        text = re.sub(r'(?ms)^(\x60{3,}|~{3,})[^\n]*\n.*?^\1\s*$|<!--.*?-->|\x60[^\x60]*\x60', '', text)
        return sorted(set(re.findall(r'(?<![\w.-])@([\w:-]+(?:\.[\w:-]+)*)', text)))

    cited = set()
    seen = set()
    pending = [root]
    while pending:
        source = pending.pop()
        if source in seen:
            continue
        seen.add(source)
        text = source.read_text(encoding='utf-8')
        text = re.sub(r'(?<!\\)%[^\n]*', '', text)
        text = re.sub(r'\\begin\{(verbatim|lstlisting|minted|comment)\}.*?\\end\{\1\}', '', text, flags=re.S)
        for name in re.findall(r'\\(?:input|include)\s*\{([^}]+)\}', text):
            chapter = (root.parent / name.strip()).resolve()
            if not chapter.suffix:
                chapter = chapter.with_suffix('.tex')
            if chapter.suffix.lower() != '.tex' or root.parent not in chapter.parents:
                raise ValueError(f'Cannot scan included file {name} as part of {root.parent}')
            pending.append(chapter)
        for group in re.findall(
            r'\\(?:(?:auto|paren|text|foot|smart|super|full)?cite[a-z]*)\*?\s*'
            r'(?:\[[^\]]*\]\s*)*\{([^}]+)\}', text, re.I
        ):
            cited.update(key.strip() for key in group.split(',') if key.strip())
    return sorted(cited)


def check_metadata(entries, errors, warnings):
    import requests

    checks = []
    with requests.Session() as session:
        session.headers['User-Agent'] = 'CitationValidator/1.0 (Citation Management Tool)'
        for entry in entries:
            fields = entry['fields']
            key = entry['key']
            doi = fields.get('doi', '').strip()
            if not doi:
                continue
            valid, metadata = verify_doi(doi, session)
            check = {'entry': key, 'doi': doi, 'registered': valid, 'compared': [], 'differences': []}
            checks.append(check)
            if valid is None:
                warnings.append({'type': 'doi_unverified', 'entry': key, 'severity': 'medium',
                                 'message': f'{key}: could not verify DOI {doi}'})
                continue
            if not valid:
                errors.append({'type': 'invalid_doi', 'entry': key, 'severity': 'high',
                               'message': f'{key}: DOI does not resolve: {doi}'})
                continue
            for field, registered in (metadata or {}).items():
                value = fields.get(field)
                if not value or not registered:
                    continue
                check['compared'].append(field)
                if normalize(field, value) != normalize(field, registered):
                    check['differences'].append(field)
                    warnings.append({'type': 'metadata_mismatch', 'entry': key, 'field': field,
                                     'severity': 'medium', 'registered': registered, 'value': value,
                                     'message': f'{key}: check {field} "{value}" against "{registered}" for {doi}'})
            if len(check['compared']) < 3:
                warnings.append({'type': 'metadata_incomplete', 'entry': key, 'severity': 'medium',
                                 'message': f"{key}: DOI registered, compared fields: {check['compared']}"})
    return checks


def validate_file(filepath, check_dois, min_count, max_count, venue, manuscript_filepath):
    entries = parse_bibtex_file(filepath)
    if not entries:
        raise ValueError(f'No bibliography entries could be read from {filepath}')
    errors, warnings = [], []
    for entry in entries:
        validate_entry(entry, errors, warnings)
    duplicates = detect_duplicates(entries)
    doi_checks = check_metadata(entries, errors, warnings) if check_dois else None

    bib_keys = {entry['key'] for entry in entries}
    manuscript = {'checked': bool(manuscript_filepath)}
    count = len(entries)
    basis = 'bibliography entries'
    if manuscript_filepath:
        cited = set(parse_manuscript_citations(manuscript_filepath))
        missing = sorted(cited - bib_keys)
        unused = sorted(bib_keys - cited)
        count = len(cited & bib_keys)
        basis = 'distinct cited keys found in bibliography'
        manuscript.update(manuscript_filepath=manuscript_filepath, cited_keys=sorted(cited),
                          missing_keys=missing, unused_keys=unused, resolved_count=count)
        for key in missing:
            errors.append({'type': 'unresolved_citation', 'entry': key, 'severity': 'high',
                           'message': f'{key}: cited but not defined in the bibliography'})
        for key in unused:
            warnings.append({'type': 'unused_citation', 'entry': key, 'severity': 'medium',
                             'message': f'{key}: not found in the scanned manuscript'})
        if not cited:
            warnings.append({'type': 'no_citations_detected', 'severity': 'medium',
                             'message': 'No citation keys detected. Check the rendered manuscript.'})

    comparison = {'count': count, 'basis': basis, 'minimum': min_count, 'maximum': max_count}
    if min_count is not None and count < min_count:
        errors.append({'type': 'below_requested_minimum', 'severity': 'high',
                       'message': f'{count} {basis}, below the specified minimum of {min_count}'})
    if max_count is not None and count > max_count:
        errors.append({'type': 'above_requested_maximum', 'severity': 'high',
                       'message': f'{count} {basis}, above the specified maximum of {max_count}'})
    if venue:
        low, high, name = VENUE_ESTIMATES[venue]
        position = 'below' if count < low else 'above' if count > high else 'within'
        comparison['venue_estimate'] = {'name': name, 'low': low, 'high': high, 'position': position}

    invalid = {error.get('entry') for error in errors}
    return {
        'filepath': filepath, 'total_entries': len(entries),
        'entries_without_errors': sum(entry['key'] not in invalid for entry in entries),
        'errors': errors, 'warnings': warnings, 'duplicates': duplicates,
        'doi_checks': doi_checks, 'reference_count': comparison, 'manuscript_results': manuscript,
    }


def _extract_year_crossref(message: dict) -> str:
    for field in ('published-print', 'published-online', 'published', 'issued'):
        parts = message.get(field, {}).get('date-parts')
        if parts and parts[0]:
            return str(parts[0][0])
    return ''



def normalize(field, value):
    if field == 'author':
        names = re.split(r'\s+and\s+', value, flags=re.I)
        value = ' and '.join(' '.join(reversed(name.split(',', 1))) for name in names)
    return re.sub(r'[^\w]', '', value.casefold())


def main():
    parser = argparse.ArgumentParser(description='Check a BibTeX file and compare it with a manuscript')
    parser.add_argument('file', help='BibTeX file')
    parser.add_argument('--manuscript', help='LaTeX or Markdown manuscript')
    parser.add_argument('--check-dois', action='store_true', help='Check registration and compare available metadata')
    parser.add_argument('--min-count', type=int, help='Explicit lower bound on references')
    parser.add_argument('--max-count', type=int, help='Explicit upper bound on references')
    parser.add_argument('--venue', type=str.lower, choices=VENUE_ESTIMATES,
                        help='Compare to a rough estimate, not a submission requirement')
    parser.add_argument('--report', help='Write a detailed JSON report')
    parser.add_argument('--verbose', action='store_true', help='Show the fields compared for each DOI')
    args = parser.parse_args()
    if args.min_count is not None and args.max_count is not None and args.min_count > args.max_count:
        parser.error('--min-count exceeds --max-count')
    try:
        report = validate_file(args.file, args.check_dois, args.min_count, args.max_count,
                               args.venue, args.manuscript)
    except (OSError, ValueError) as error:
        parser.error(str(error))

    print(f"Bibliography: {report['total_entries']} entries, {report['entries_without_errors']} without errors")
    ms = report['manuscript_results']
    if ms['checked']:
        print(f"Source scan: {len(ms['cited_keys'])} distinct keys, {len(ms['missing_keys'])} unresolved, "
              f"{len(ms['unused_keys'])} not found in manuscript")
    counts = report['reference_count']
    print(f"Count: {counts['count']} {counts['basis']}")
    if args.min_count is not None or args.max_count is not None:
        print(f"Requested limits: minimum {args.min_count}, maximum {args.max_count}")
    if args.venue:
        estimate = counts['venue_estimate']
        print(f"{estimate['name']}: {estimate['position']} rough range {estimate['low']}-{estimate['high']} "
              "(not a submission requirement)")
    if args.check_dois:
        checks = report['doi_checks']
        print(f"DOIs: {len(checks)} checked, {sum(c['registered'] is True for c in checks)} registered, "
              f"{report['total_entries'] - len(checks)} entries without DOI")
        print(f"Title, author and year all compared: {sum(len(c['compared']) == 3 for c in checks)}, "
              f"entries with differences: {sum(bool(c['differences']) for c in checks)}")
        if args.verbose:
            for check in checks:
                print(f"{check['entry']}: compared {check['compared']}")
    for category in ('errors', 'warnings', 'duplicates'):
        print(f"{category.capitalize()}: {len(report[category])}")
        for item in report[category]:
            print(item['message'])
    if args.report:
        Path(args.report).write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')
    if report['errors'] or any(item['type'] == 'duplicate_key' for item in report['duplicates']):
        sys.exit(1)


if __name__ == '__main__':
    main()
