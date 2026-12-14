"""Remove repeated BibTeX entries without discarding conflicting records or citation keys."""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'k-dense/skills/citation-management/scripts'))
from _common import parse_bibtex


def deduplicate(text):
    seen = set()
    chunks = []
    start = 0
    for entry in parse_bibtex(text):
        raw = entry['raw']
        offset = text.index(raw, start)
        chunks.append(text[start:offset])
        identity = (entry['key'], entry['type'], frozenset(entry['fields'].items()))
        if identity not in seen:
            chunks.append(raw)
            seen.add(identity)
        start = offset + len(raw)
    chunks.append(text[start:])
    return ''.join(chunks)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('bibliography', type=Path)
    parser.add_argument('-o', '--output', type=Path, help='Write to a new file')
    args = parser.parse_args()
    result = deduplicate(args.bibliography.read_text(encoding='utf-8'))
    if args.output:
        with args.output.open('x', encoding='utf-8') as out:
            out.write(result)
    else:
        sys.stdout.write(result)
