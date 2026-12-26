import { mkdir, readFile, rename, symlink, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from 'vitest';
import { json } from '../../support/workbench-server.mjs';
import { createWorkspace } from './fixture';

test('paper view lists folders marked by research.json and follows filesystem changes', async () => {
  const { workspace, api } = await createWorkspace();
  const root = workspace.directory;
  await mkdir(path.join(root, 'research', 'attention'), { recursive: true });
  await mkdir(path.join(root, 'loose'));
  await mkdir(path.join(root, 'broken'));
  await mkdir(path.join(root, 'ordinary', 'research.json'), { recursive: true });
  await mkdir(path.join(root, '.pi'));
  await writeFile(path.join(root, 'loose', 'unmarked.pdf'), 'pdf');
  await writeFile(path.join(root, 'ordinary', 'notes.txt'), 'notes');
  await writeFile(path.join(root, 'research', 'attention', 'paper.pdf'), 'pdf');
  await writeFile(path.join(root, 'research', 'attention', 'research.json'),
    JSON.stringify({ type: 'paper', title: 'Attention Is All You Need', main: 'paper.pdf' }));
  await writeFile(path.join(root, 'broken', 'research.json'), '{invalid');
  await writeFile(path.join(root, '.pi', 'research.json'), JSON.stringify({ type: 'paper' }));
  await symlink(root, path.join(root, 'loop'), process.platform === 'win32' ? 'junction' : 'dir');
  async function papers(query = '') {
    const response = await api(`/files?view=papers${query}`);
    expect(response.status).toBe(200);
    return (await response.json()) as { path: string; marker?: { main?: string; title?: string } }[];
  }
  expect(await papers()).toEqual([expect.objectContaining({
    path: 'research/attention', kind: 'directory',
    marker: { type: 'paper', title: 'Attention Is All You Need', main: 'research/attention/paper.pdf' },
  })]);
  expect((await papers('&q=all you need')).map(entry => entry.path)).toEqual(['research/attention']);
  expect(await papers('&path=loose')).toEqual([]);
  const listed = await (await api('/files?path=research')).json();
  expect(listed).toContainEqual(expect.objectContaining({ path: 'research/attention', marker: expect.objectContaining({ type: 'paper' }) }));
  const rootEntries = await (await api('/files')).json();
  const broken = rootEntries.find((entry: { path: string }) => entry.path === 'broken');
  expect(broken).toBeDefined();
  expect(broken).not.toHaveProperty('marker');
  const ordinary = rootEntries.find((entry: { path: string }) => entry.path === 'ordinary');
  expect(ordinary).toMatchObject({ kind: 'directory' });
  expect(ordinary).not.toHaveProperty('marker');
  expect(rootEntries).not.toContainEqual(expect.objectContaining({ path: '.pi' }));
  const search = await api('/files?q=notes.txt');
  expect(search.status).toBe(200);
  expect(await search.json()).toEqual([expect.objectContaining({ path: 'ordinary/notes.txt', kind: 'file' })]);
  await rename(path.join(root, 'research'), path.join(root, 'renamed'));
  expect((await papers()).map(entry => entry.marker?.main)).toEqual(['renamed/attention/paper.pdf']);
  await unlink(path.join(root, 'renamed', 'attention', 'research.json'));
  expect(await papers()).toEqual([]);
  expect((await api('/files?view=papers&path=..')).status).toBe(400);
  expect((await api('/files?view=unknown')).status).toBe(400);
});

test('folders can be marked and unmarked as papers, choosing the shallowest PDF as main', async () => {
  const { workspace, api } = await createWorkspace();
  const root = workspace.directory;
  await mkdir(path.join(root, 'paper', 'translation'), { recursive: true });
  await writeFile(path.join(root, 'paper', 'translation', 'paper.zh.pdf'), 'zh');
  await writeFile(path.join(root, 'paper', 'Original.pdf'), 'en');
  await mkdir(path.join(root, 'empty'));
  const mark = (body: object) => api('/files', json('PATCH', body));
  const marked = await mark({ path: 'paper', type: 'paper' });
  expect(marked.status).toBe(200);
  expect(await marked.json()).toMatchObject({ marker: { type: 'paper', title: 'Original', main: 'paper/Original.pdf' } });
  expect(JSON.parse(await readFile(path.join(root, 'paper', 'research.json'), 'utf8'))).toEqual({ type: 'paper', title: 'Original', main: 'Original.pdf' });
  const metadata = { title: 'Published title', tags: ['survey'], custom: { reviewed: true } };
  await writeFile(path.join(root, 'paper', 'research.json'), JSON.stringify({ ...metadata, type: 'dataset', main: 'old.pdf' }));
  const updated = await mark({ path: 'paper', type: 'paper' });
  expect(updated.status).toBe(200);
  expect(await updated.json()).toMatchObject({ marker: { type: 'paper', title: metadata.title, main: 'paper/Original.pdf' } });
  expect(JSON.parse(await readFile(path.join(root, 'paper', 'research.json'), 'utf8')))
    .toEqual({ ...metadata, type: 'paper', main: 'Original.pdf' });
  expect((await mark({ path: 'empty', type: 'paper' })).status).toBe(400);
  expect((await mark({ path: 'paper/Original.pdf', type: 'paper' })).status).toBe(400);
  expect((await mark({ path: '../outside', type: 'paper' })).status).toBe(400);
  expect((await mark({ path: 'paper', type: null })).status).toBe(200);
  expect(await (await api('/files?view=papers')).json()).toEqual([]);
});

test('paper view finds papers inside folders marked as another material type', async () => {
  const { workspace, api } = await createWorkspace();
  const collection = path.join(workspace.directory, 'collection');
  await mkdir(path.join(collection, 'article'), { recursive: true });
  await writeFile(path.join(collection, 'research.json'), JSON.stringify({ type: 'dataset', title: 'Study' }));
  await writeFile(path.join(collection, 'article', 'research.json'), JSON.stringify({ type: 'paper', title: 'Study results' }));
  const all = await (await api('/files')).json();
  expect(all).toContainEqual(expect.objectContaining({ path: 'collection', marker: { type: 'dataset', title: 'Study' } }));
  for (const resource of ['/files?view=papers', '/files?view=papers&q=study']) {
    const papers = await (await api(resource)).json();
    expect(papers.map((entry: { path: string }) => entry.path)).toEqual(['collection/article']);
  }
});

test('importing as a paper writes a marker and reports the main PDF', async () => {
  const { workspace, api } = await createWorkspace();
  const root = workspace.directory;
  async function upload(names: string[], metadata: Record<string, unknown>) {
    const form = new FormData();
    form.set('metadata', JSON.stringify({ target: '', ...metadata }));
    names.forEach(name => form.append('files', new Blob(['x']), name));
    return api('/imports', { method: 'POST', body: form });
  }
  const single = await upload(['Attention.pdf'], { paper: true });
  expect(single.status).toBe(201);
  expect(await single.json()).toMatchObject({ path: 'Attention', main: 'Attention/Attention.pdf' });
  expect(JSON.parse(await readFile(path.join(root, 'Attention', 'research.json'), 'utf8')))
    .toEqual({ type: 'paper', title: 'Attention', main: 'Attention.pdf' });
  const folder = await upload(['notes.md', 'src/figure.pdf', 'main.pdf'], { paper: true, folderName: 'BERT' });
  expect(await folder.json()).toMatchObject({ path: 'BERT', main: 'BERT/main.pdf' });
  expect((await upload(['notes.md'], { paper: true })).status).toBe(400);
  expect(await (await upload(['plain.pdf'], {})).json()).not.toHaveProperty('main');
});

test('a paper can be marked when its original PDF is nested in the source tree', async () => {
  const { workspace, api } = await createWorkspace();
  const source = path.join(workspace.directory, 'paper', 'source', 'journal', 'issue');
  await mkdir(source, { recursive: true });
  await writeFile(path.join(source, 'Article.pdf'), 'paper');
  const marked = await api('/files', json('PATCH', { path: 'paper', type: 'paper' }));
  expect(marked.status).toBe(200);
  const marker = { type: 'paper', title: 'Article', main: 'paper/source/journal/issue/Article.pdf' };
  expect(await marked.json()).toMatchObject({ path: 'paper', marker });
  expect(await (await api('/files?view=papers')).json()).toContainEqual(expect.objectContaining({ path: 'paper', marker }));
});

test('file search matches names recursively, honors the paper view and skips internal files', async () => {
  const { workspace, api } = await createWorkspace();
  const root = workspace.directory;
  await mkdir(path.join(root, 'notes', 'deep'), { recursive: true });
  await mkdir(path.join(root, '.pi'));
  await writeFile(path.join(root, 'Survey.pdf'), 'a');
  await writeFile(path.join(root, 'notes', 'deep', 'survey-notes.md'), 'b');
  await writeFile(path.join(root, 'notes', 'other.md'), 'survey content outside the search scope');
  await writeFile(path.join(root, '.pi', 'survey.jsonl'), 'd');
  async function search(query: string) {
    const response = await api(`/files?${query}`);
    expect(response.status).toBe(200);
    return (await response.json()).map((entry: { path: string }) => entry.path);
  }
  expect(await search('q=SURVEY')).toEqual(['notes/deep/survey-notes.md', 'Survey.pdf']);
  expect(await search('q=survey&view=papers')).toEqual([]);
  expect(await search('q=survey&path=notes')).toEqual(['notes/deep/survey-notes.md']);
  expect(await search('q=survey&path=notes/deep')).toEqual(['notes/deep/survey-notes.md']);
  expect(await search('q=missing')).toEqual([]);
});
