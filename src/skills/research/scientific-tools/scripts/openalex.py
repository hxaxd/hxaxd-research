"""Search OpenAlex with numbered pages for anonymous or semantic queries."""

import argparse
import os
import sys
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'k-dense/skills/paper-lookup/scripts'))
from paginate import APIS, Api, emit, redact_url, walk


def numbered_pages(size, semantic):
    source = APIS['openalex']

    def build_url(query, page, _limit):
        params = dict(parse_qsl(query, keep_blank_values=True))
        for key in ('cursor', 'per-page'):
            params.pop(key, None)
        # Changing per_page for the last request would shift its start offset.
        params.update(page=page, per_page=size)
        if os.environ.get('OPENALEX_API_KEY'):
            params['api_key'] = os.environ['OPENALEX_API_KEY']
        return 'https://api.openalex.org/works?' + urlencode(params)

    def parse(payload, page):
        result = source.parse(payload, page)
        more = result.records and (result.total is None or page * size < result.total)
        result.next_state = page + 1 if more else None
        return result

    return Api('openalex', 1.0 if semantic else source.delay, build_url, parse, initial_state=1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--query', required=True, help='OpenAlex Works query parameters')
    parser.add_argument('--page-size', type=int, default=100)
    parser.add_argument('--max-records', type=int, default=1000)
    parser.add_argument('--max-calls', type=int, default=50)
    parser.add_argument('-o', '--output')
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('-v', '--verbose', action='store_true')
    args = parser.parse_args()
    if min(args.page_size, args.max_records, args.max_calls) < 1:
        parser.error('Page size, record limit and call limit must be positive')

    params = dict(parse_qsl(args.query, keep_blank_values=True))
    semantic = 'search.semantic' in params
    api = APIS['openalex']
    if semantic or not (os.environ.get('OPENALEX_API_KEY') or params.get('api_key')):
        size = min(args.page_size, args.max_records, 50 if semantic else 100)
        if args.max_records > 10_000:
            print('Numbered pages cover at most 10,000 records.', file=sys.stderr)
            args.max_records = 10_000
        if args.max_records > 10_000 // size * size:
            size = next(n for n in range(size, 0, -1) if 10_000 % n == 0)
        api = numbered_pages(size, semantic)

    if args.dry_run:
        first = api.build_url(args.query, api.initial_state, args.page_size)
        emit({'api': api.name, 'first_url': redact_url(first), 'delay_seconds': api.delay}, args.output)
        return 0

    records, counts, urls = walk(api, args.query, page_size=args.page_size,
                                max_records=args.max_records, max_calls=args.max_calls, verbose=args.verbose)
    emit({'api': api.name, 'query': urlsplit(redact_url('?' + args.query)).query,
          'provenance': {'urls': urls, 'delay_seconds': api.delay},
          'reconciliation': counts.as_dict(), 'records': records}, args.output)
    if not counts.complete:
        print(f'Incomplete search: {counts.retrieved} records, expected {counts.expected}.', file=sys.stderr)
    return 0 if counts.ok else 4


if __name__ == '__main__':
    sys.exit(main())
