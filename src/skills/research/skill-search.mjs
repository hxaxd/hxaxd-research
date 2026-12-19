import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const catalog = new URL('./resources/k-dense/docs/skills.md', import.meta.url);
const query = process.argv.slice(2).join(' ').trim().toLowerCase();
const terms = query.split(/\s+/).filter(Boolean);
const results = [];
let category;

function contains(text, term) {
  return /^[a-z0-9]+$/.test(term) ? text.split(/[^a-z0-9]+/).includes(term) : text.includes(term);
}

for (const line of readFileSync(catalog, 'utf8').split(/\r?\n/)) {
  if (line.startsWith('## ')) category = line.slice(3);
  const item = line.match(/^- \[([^\]]+)\]\(([^)]+)\) (.+)$/);
  if (!item) continue;

  const [, name, link, purpose] = item;
  const path = fileURLToPath(new URL(link, catalog));
  const brief = `${name} ${purpose}`.toLowerCase();
  const more = terms.filter(term => !contains(brief, term));
  if (more.length && query !== category) {
    const description = readFileSync(path, 'utf8').match(/^description: (.+)$/m)[1].toLowerCase();
    if (!more.every(term => contains(description, term))) continue;
  }

  const rank = name === query ? Infinity : terms.length - more.length;
  results.push({ category, name, purpose, path, rank });
}

if (!results.length) {
  console.log('没有匹配的工具。减少关键词，或运行 node skill-search.mjs 浏览全部工具。');
}

let heading;
for (const item of results.sort((a, b) => b.rank - a.rank)) {
  if (item.category !== heading) {
    heading = item.category;
    console.log(`\n${heading}`);
  }
  console.log(`${item.name}  ${item.purpose}`);
  if (query) console.log(item.path);
}
