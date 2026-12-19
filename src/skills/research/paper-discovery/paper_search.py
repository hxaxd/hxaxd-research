"""Search public DBLP and OpenReview records or read one public OpenReview forum."""

import argparse
import re
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent / 'paper-lookup/scripts'))
from paginate import Api, Page, emit, walk


def dblp_url(query, offset, limit):
    return 'https://dblp.org/search/publ/api?' + urlencode(
        {'q': query, 'format': 'json', 'h': limit, 'f': offset})


def dblp_page(payload, offset):
    hits = payload['result']['hits']
    total = int(hits['@total'])
    records = []
    for hit in hits.get('hit', []):
        info = hit['info']
        authors = info.get('authors', {}).get('author', [])
        if not isinstance(authors, list):
            authors = [authors]
        records.append({
            'title': info['title'],
            'authors': [a['text'] if isinstance(a, dict) else a for a in authors],
            'year': int(info['year']) if info.get('year') else None,
            'venue': info.get('venue'), 'doi': info.get('doi'),
            'url': info.get('url') or info.get('ee'), 'ee': info.get('ee'),
        })
    end = offset + len(records)
    return Page(records, total, end if records and end < total else None)


def forum_id(value):
    url = urlsplit(value)
    if url.hostname in ('openreview.net', 'www.openreview.net') and url.path == '/forum':
        value = parse_qs(url.query).get('id', [''])[0]
    if not re.fullmatch(r'[A-Za-z0-9_-]+', value):
        raise argparse.ArgumentTypeError('Expected a forum ID or an OpenReview forum URL')
    return value


def openreview_page(payload, offset):
    notes = payload['notes']
    total = payload['count']
    records = []
    for note in notes:
        content = {k: v['value'] if isinstance(v, dict) and 'value' in v else v
                   for k, v in note['content'].items()}
        thread = note['forum']
        url = 'https://openreview.net/forum?id=' + thread
        if note['id'] != thread:
            url += '&noteId=' + note['id']
        records.append({
            'id': note['id'], 'forum': thread, 'replyto': note.get('replyto'), 'url': url,
            'invitations': note.get('invitations', []), 'signatures': note.get('signatures', []),
            'cdate': note.get('cdate'), 'pdate': note.get('pdate'),
            'title': content.get('title'), 'authors': content.get('authors'),
            'venue': content.get('venue'), 'doi': content.get('doi'), 'content': content,
        })
    end = offset + len(notes)
    return Page(records, total, end if notes and end < total else None)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', choices=['dblp', 'openreview'])
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument('--query')
    target.add_argument('--forum', type=forum_id, help='Public OpenReview forum ID or URL')
    parser.add_argument('--venue', help='OpenReview venue ID for a paper search')
    parser.add_argument('--max-records', type=int, default=100)
    parser.add_argument('-o', '--output')
    args = parser.parse_args()
    if args.max_records < 1:
        parser.error('--max-records must be positive')
    if args.query is not None and not args.query.strip():
        parser.error('--query must contain search terms')
    if args.source == 'dblp' and (args.forum or args.venue):
        parser.error('DBLP accepts --query only')
    if args.forum and args.venue:
        parser.error('--venue applies only to a paper search')

    def openreview_url(query, offset, limit):
        params = {'offset': offset, 'limit': limit}
        path = 'https://api2.openreview.net/notes'
        if args.forum:
            params['forum'] = query
        else:
            path += '/search'
            params.update(term=query, source='forum')
            if args.venue:
                params['venueid'] = args.venue
        return path + '?' + urlencode(params)

    api = (Api('dblp', 1, dblp_url, dblp_page) if args.source == 'dblp'
           else Api('openreview', 1, openreview_url, openreview_page))
    records, counts, urls = walk(api, args.forum or args.query, page_size=100,
                                max_records=args.max_records, max_calls=50, verbose=False)
    emit({'api': api.name, 'provenance': {'urls': urls},
          'reconciliation': counts.as_dict(), 'records': records}, args.output)
    return 0 if counts.ok else 4


if __name__ == '__main__':
    sys.exit(main())
