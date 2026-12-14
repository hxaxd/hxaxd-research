"""Collect paper identifiers from search results for extract_metadata.py --input."""

import argparse
import json
import sys
from pathlib import Path


def identifiers(payload):
    if isinstance(payload, dict):
        payload = next((payload[k] for k in ('records', 'results', 'entries') if k in payload), None)
    if not isinstance(payload, list):
        raise ValueError('Expected an array or records, results or entries from a paper search')
    keys = ('doi', 'DOI', 'pmid', 'pmcid', 'arxiv_id_versioned', 'arxiv_id', 'url', 'URL')
    for index, row in enumerate(payload, 1):
        if isinstance(row, dict):
            values = (str(row[k]).strip() for k in keys if row.get(k))
            row = next((value for value in values if value), '')
        if not isinstance(row, str) or len(row.strip().splitlines()) != 1:
            raise ValueError(f'Record {index} has no usable DOI, PMID, PMCID, arXiv ID or URL')
        yield row.strip()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('-o', '--output', type=Path)
    args = parser.parse_args()
    try:
        results = json.loads(args.input.read_text(encoding='utf-8-sig'))
        text = ''.join(identifier + '\n' for identifier in identifiers(results))
    except ValueError as error:
        parser.error(str(error))
    if args.output:
        args.output.write_text(text, encoding='utf-8')
    else:
        sys.stdout.write(text)
