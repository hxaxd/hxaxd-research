import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const query = process.argv.slice(2).join(' ').trim().toLowerCase();
if (!query) {
  console.error('Usage: node skill-search.mjs <skill name or English keywords>');
  process.exit(1);
}

const catalog = new URL('../../k-dense/docs/skills.md', import.meta.url);
const entries = /^- \*\*\[(.+?)\]\((\.\.\/skills\/([^/]+)\/SKILL\.md)\)\*\* - (.+)$/gm;
const terms = query.split(/\s+/);
const matches = [];
for (const [, title, link, name, summary] of readFileSync(catalog, 'utf8').matchAll(entries)) {
  const heading = `${name} ${title}`.toLowerCase();
  const text = `${heading} ${summary.toLowerCase()}`;
  if (!terms.every(term => text.includes(term))) continue;
  const exact = name === query || title.toLowerCase() === query;
  const rank = exact ? Infinity : terms.filter(term => heading.includes(term)).length;
  matches.push({ rank, name, summary, link });
}

const results = matches.sort((a, b) => b.rank - a.rank).slice(0, 6);
console.log(`Showing ${results.length} of ${matches.length} matches`);
for (const { name, summary, link } of results) {
  console.log(`\n${name} — ${summary.length > 240 ? summary.slice(0, 240) + '…' : summary}`);
  console.log(fileURLToPath(new URL(link, catalog)));
}
