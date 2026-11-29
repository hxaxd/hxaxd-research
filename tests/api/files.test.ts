import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, symlink, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { json, startWorkbenchServer } from '../support/workbench-server.mjs';
import { subscribe } from '../support/server-events';

let server: Awaited<ReturnType<typeof startWorkbenchServer>>;
let workspace: Awaited<ReturnType<typeof server.createWorkspace>>;
const limits = { textBytes: 60, previewBytes: 30, uploadFileBytes: 32, uploadTotalBytes: 48, uploadFiles: 3 };
beforeAll(async () => { server = await startWorkbenchServer({ files: limits }); }, 35_000);
beforeEach(async () => { workspace = await server.createWorkspace(); });
afterAll(async () => { await server?.close(); });

function api(resource: string, init?: RequestInit) {
  return server.api(workspace.resource + resource, init);
}

test('raw and preview requests both require an existing workspace', async () => {
  const workspaceId = randomUUID();
  const directory = path.join(server.dataDir, 'workspaces', workspaceId);
  await mkdir(directory);
  await writeFile(path.join(directory, 'private.txt'), 'directory without workspace metadata');
  const raw = await server.api('/workspaces/' + workspaceId + '/file?path=private.txt');
  const rendered = await server.api('/workspaces/' + workspaceId + '/preview/private.txt');
  expect(raw.status).toBe(404);
  expect(rendered.status).toBe(404);
  expect(await raw.json()).toMatchObject({ error: { code: 'not_found' } });
  expect(await rendered.json()).toMatchObject({ error: { code: 'not_found' } });
});

test('application configuration controls preview and upload limits through the file APIs', async () => {
  const root = workspace.directory;
  const preview = 'a'.repeat(limits.previewBytes);
  await writeFile(path.join(root, 'note.txt'), preview + 'b'.repeat(limits.textBytes - limits.previewBytes));
  expect(await (await api('/file?path=note.txt&format=text')).json()).toMatchObject({ text: preview, truncated: true });
  const large = 'c'.repeat(limits.textBytes + 1);
  await writeFile(path.join(root, 'large.txt'), large);
  expect((await api('/file?path=large.txt&format=text')).status).toBe(413);
  expect(await (await api('/file?path=large.txt')).text()).toBe(large);
  async function upload(contents: string[]) {
    const form = new FormData();
    form.set('metadata', JSON.stringify({ target: '', folderName: 'imported' }));
    contents.forEach((text, index) => form.append('files', new Blob([text]), `${index}.txt`));
    return api('/imports', { method: 'POST', body: form });
  }
  const first = 'x'.repeat(limits.uploadFileBytes);
  const second = 'y'.repeat(limits.uploadTotalBytes - limits.uploadFileBytes);
  expect((await upload([first + 'x'])).status).toBe(413);
  expect((await upload([first, second + 'y'])).status).toBe(413);
  const accepted = await upload([first, second]);
  expect(accepted.status).toBe(201);
  expect(await (await api('/file?path=imported/0.txt')).text()).toBe(first);
  expect(await (await api('/file?path=imported/1.txt')).text()).toBe(second);
});

test('text previews never cut a UTF-8 character in half', async () => {
  const prefix = '中'.repeat(9) + 'ab';
  const text = prefix + '文末';
  await writeFile(path.join(workspace.directory, 'chinese.txt'), text);
  const response = await api('/file?path=chinese.txt&format=text');
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ text: prefix, truncated: true, size: Buffer.byteLength(text) });
});

test('the material tree hides only the root workspace identity file', async () => {
  const nested = path.join(workspace.directory, 'nested');
  await mkdir(nested);
  await writeFile(path.join(nested, 'workspace.json'), '{}');
  const paths = async (query = '') => (await (await api('/files' + query)).json()).map((entry: { path: string }) => entry.path);
  expect(await paths()).not.toContain('workspace.json');
  expect(await paths('?q=workspace.json')).toEqual(['nested/workspace.json']);
  expect((await api('/file?path=workspace.json')).status).toBe(200);
});

test('batch imports accept the configured file count and reject larger batches without saving files', async () => {
  function upload(folderName: string, names: string[]) {
    const form = new FormData();
    form.set('metadata', JSON.stringify({ folderName }));
    for (const name of names) form.append('files', new Blob([name]), name);
    return api('/imports', { method: 'POST', body: form });
  }

  const accepted = await upload('accepted', ['first.txt', 'second.txt', 'third.txt']);
  expect(accepted.status).toBe(201);
  expect(await accepted.json()).toMatchObject({ path: 'accepted', files: 3 });
  expect(await (await api('/file?path=accepted/first.txt')).text()).toBe('first.txt');
  expect(await (await api('/file?path=accepted/second.txt')).text()).toBe('second.txt');

  const rejected = await upload('rejected', ['first.txt', 'second.txt', 'third.txt', 'fourth.txt']);
  expect(rejected.status).toBe(413);
  expect(await (await api('/files')).json()).not.toContainEqual(expect.objectContaining({ name: 'rejected' }));
});

async function expectFileError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  expect(await response.json()).toMatchObject({ error: { code } });
}

const materialFile = (path: string) => '/file?' + new URLSearchParams({ path });

test('creates an empty text file without overwriting an existing path', async () => {
  const create = (path: string, content?: string) => api('/files', json('POST', { path, kind: 'file', content }));
  const created = await create('draft.txt');
  expect(created.status).toBe(201);
  expect(await created.json()).toEqual({ path: 'draft.txt', kind: 'file', mtimeMs: expect.any(Number) });
  await expectFileError(await create('draft.txt', 'replacement'), 409, 'conflict');
  expect(await (await api(materialFile('draft.txt'))).text()).toBe('');
  await expectFileError(await create('missing/draft.txt'), 404, 'directory_missing');
  await expectFileError(await create('large.txt', '文'.repeat(21)), 413, 'too_large');
  await expectFileError(await create('binary.txt', '\0'), 400, 'binary_file');
});

test('text saves check the disk modification time and can explicitly overwrite a conflict', async () => {
  const file = 'draft.txt';
  const resource = materialFile(file);
  await writeFile(path.join(workspace.directory, file), 'original');
  const initial = await (await api(resource + '&format=text')).json();
  expect(initial).toMatchObject({ path: file, text: 'original', truncated: false, mtimeMs: expect.any(Number) });
  const save = (text: string, expectedMtimeMs = initial.mtimeMs, force = false) => api('/file', json('PUT', {
    path: file, text, expectedMtimeMs, force,
  }));
  const saved = await save('已修改');
  expect(saved.status).toBe(200);
  const result = await saved.json();
  expect(result).toEqual({ path: file, size: 9, mtimeMs: expect.any(Number) });
  expect(await (await api(resource + '&format=text')).json()).toMatchObject({ text: '已修改', mtimeMs: result.mtimeMs });
  const stale = result.mtimeMs - 1000;
  await expectFileError(await save('stale', stale), 409, 'file_changed');
  expect(await (await api(resource)).text()).toBe('已修改');
  expect((await save('overwrite', stale, true)).status).toBe(200);
  await expectFileError(await save('contains\0NUL', stale, true), 400, 'binary_file');
  await expectFileError(await save('文'.repeat(21), stale, true), 413, 'too_large');
  expect(await (await api(resource)).text()).toBe('overwrite');
});

test('saving text does not replace existing binary, PDF, image or truncated content', async () => {
  for (const [name, contents, status, code] of [
    ['binary.bin', Buffer.from([255, 254, 253]), 400, 'binary_file'],
    ['drawing.svg', '<svg/>', 400, 'binary_file'],
    ['paper.pdf', '%PDF-1.5', 400, 'binary_file'],
    ['truncated.txt', 'x'.repeat(limits.previewBytes + 1), 413, 'too_large'],
  ] as const) {
    await writeFile(path.join(workspace.directory, name), contents);
    const result = await api('/file', json('PUT', { path: name, text: 'replacement', force: true }));
    await expectFileError(result, status, code);
    expect(Buffer.from(await (await api(materialFile(name))).arrayBuffer())).toEqual(Buffer.from(contents));
  }
});

test('material mutations reject workspace control paths regardless of case', async () => {
  await writeFile(path.join(workspace.directory, 'allowed.txt'), 'unchanged');
  for (const path of ['workspace.json', 'WORKSPACE.JSON', '.pi', '.PI\\notes.txt']) {
    await expectFileError(await api('/files', json('POST', { path, kind: 'file' })), 400, 'invalid_path');
    await expectFileError(await api('/file', json('PUT', { path, text: 'changed', force: true })), 400, 'invalid_path');
    await expectFileError(await api('/file', json('PATCH', { path, to: 'unused' })), 400, 'invalid_path');
    await expectFileError(await api('/file', json('PATCH', { path: 'allowed.txt', to: path })), 400, 'invalid_path');
    await expectFileError(await api(materialFile(path), { method: 'DELETE' }), 400, 'invalid_path');
  }
  expect(await (await api(materialFile('allowed.txt'))).text()).toBe('unchanged');
  expect((await api('')).status).toBe(200);
});

test('renaming and moving materials keeps contents and rejects conflicts or self moves', async () => {
  const root = workspace.directory;
  const created = await api('/files', json('POST', { path: '论文材料' }));
  expect(created.status).toBe(201);
  expect(await created.json()).toEqual({ path: '论文材料' });
  await writeFile(path.join(root, '论文材料', '原文.md'), '# 论文');
  const move = (path: string, to: string) => api('/file', json('PATCH', { path, to }));
  expect(await (await move('论文材料/原文.md', '论文材料/Note.md')).json()).toEqual({ path: '论文材料/原文.md', to: '论文材料/Note.md' });
  expect((await move('论文材料/Note.md', '论文材料/NOTE.md')).status).toBe(200);
  expect(await (await move('论文材料/NOTE.md', '论文材料/NOTE.md')).json()).toEqual({ path: '论文材料/NOTE.md', to: '论文材料/NOTE.md' });
  await expectFileError(await move('论文材料', '论文材料/子目录'), 400, 'invalid_path');
  expect((await move('论文材料', '任意目录/归档')).status).toBe(200);
  expect(await (await api('/files?path=任意目录')).json()).toContainEqual(expect.objectContaining({ path: '任意目录/归档', kind: 'directory' }));
  expect(await (await api(materialFile('任意目录/归档/NOTE.md'))).text()).toBe('# 论文');
  await writeFile(path.join(root, 'existing.md'), 'existing');
  await expectFileError(await move('任意目录/归档/NOTE.md', 'existing.md'), 409, 'conflict');
  expect(await (await api(materialFile('existing.md'))).text()).toBe('existing');
});

test('deleting a material removes the file or directory tree, not its siblings', async () => {
  const root = workspace.directory;
  await mkdir(path.join(root, 'tree', 'child'), { recursive: true });
  await writeFile(path.join(root, 'tree', 'child', 'keep-until-delete.txt'), 'a');
  await writeFile(path.join(root, 'remove.txt'), 'b');
  await writeFile(path.join(root, 'sibling.txt'), 'c');
  for (const target of ['remove.txt', 'tree']) {
    const resource = materialFile(target);
    const deleted = await api(resource, { method: 'DELETE' });
    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toEqual({ path: target });
    await expectFileError(await api(resource, { method: 'DELETE' }), 404, 'file_missing');
  }
  expect((await api(materialFile('tree/child/keep-until-delete.txt'))).status).toBe(404);
  expect(await (await api(materialFile('sibling.txt'))).text()).toBe('c');
});

test('directory creation checks paths and reports conflicts without replacing existing materials', async () => {
  expect((await api('/files', json('POST', { path: '材料' }))).status).toBe(201);
  expect((await api('/files', json('POST', { path: '材料/翻译' }))).status).toBe(201);
  expect((await api('/files', json('POST', { path: '材料' }))).status).toBe(409);
  expect((await api('/files', json('POST', { path: '../外部' }))).status).toBe(400);
  expect((await api('/files', json('POST', { path: '' }))).status).toBe(400);
  expect((await api('/files', json('POST', { path: '不存在/子目录' }))).status).toBe(404);
  expect((await server.api('/workspaces/' + randomUUID() + '/files', json('POST', { path: '目录' }))).status).toBe(404);
});

test('paper view lists folders marked by research.json and follows filesystem changes', async () => {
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

test('HTML previews serve the document and its relative assets', async () => {
  const root = path.join(workspace.directory, 'panel');
  await mkdir(root);
  await writeFile(path.join(root, 'index.html'), '<img src="./figure.svg">');
  await writeFile(path.join(root, 'figure.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  const html = await api('/preview/panel/index.html');
  expect(html.status).toBe(200);
  expect(html.headers.get('Content-Type')).toContain('text/html');
  expect(html.headers.get('Content-Security-Policy')).toBe('sandbox allow-same-origin');
  expect(await html.text()).toContain('./figure.svg');
  const asset = await api('/preview/panel/figure.svg');
  expect(asset.headers.get('Content-Type')).toBe('image/svg+xml');
  expect(asset.headers.get('Content-Security-Policy')).toBe('sandbox allow-same-origin');
  expect(await asset.text()).toContain('<svg');
  const direct = await api('/file?path=panel/index.html');
  expect(direct.headers.get('Content-Security-Policy')).toBe('sandbox allow-same-origin');
  expect(await direct.text()).toContain('./figure.svg');
  expect((await api('/preview/missing')).status).toBe(404);
});

test('material events reconnect after the watched workspace directory is replaced', async () => {
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]);
  const open = async () => {
    const response = await api('/files/events', { signal });
    expect(response.status).toBe(200);
    const reader = response.body!.getReader();
    expect(new TextDecoder().decode((await reader.read()).value)).toContain(': connected');
    return reader;
  };
  try {
    const incoming = workspace.directory + '-new';
    await mkdir(incoming);
    await writeFile(path.join(incoming, 'workspace.json'), await readFile(path.join(workspace.directory, 'workspace.json')));
    const readers = [await open(), await open()];
    await rename(workspace.directory, workspace.directory + '-old');
    await rename(incoming, workspace.directory);
    // Root events can be absent or arrive before detachment; wait for the streams themselves to end.
    await Promise.allSettled(readers.map(async reader => { while (!(await reader.read()).done) {} }));
    expect(signal.aborted).toBe(false);

    const events = await subscribe(server.origin + '/api' + workspace.resource + '/files/events');
    try {
      await writeFile(path.join(workspace.directory, 'recovered.txt'), 'new workspace contents');
      expect((await events.read()).paths).toContain('recovered.txt');
    } finally { events.close(); }
  } finally { controller.abort(); }
});

test('material events reach both subscribers, skipping internal paths even after one disconnects', async () => {
  const root = workspace.directory;
  const ignored = ['.pi', '.git', 'nested/node_modules', '.venv', 'nested/__pycache__'];
  for (const directory of ignored) await mkdir(path.join(root, directory), { recursive: true });
  const url = server.origin + '/api' + workspace.resource + '/files/events';
  const first = await subscribe(url);
  const second = await subscribe(url);
  try {
    for (const directory of ignored) await writeFile(path.join(root, directory, 'internal.txt'), 'ignored');
    await writeFile(path.join(root, 'external.md'), '# 外部新增');
    const batch = await first.read();
    expect(batch.paths).toEqual(['external.md']);
    expect(await second.read()).toEqual(batch);
    first.close();
    await writeFile(path.join(root, 'after.md'), 'still listening');
    let event;
    do { event = await second.read(); } while (event.paths.every((file: string) => file === 'external.md'));
    expect(event.paths).toContain('after.md');
  } finally {
    first.close();
    second.close();
  }
});

test('file downloads support byte ranges and empty files; binary content cannot be read as text', async () => {
  const root = workspace.directory;
  await writeFile(path.join(root, 'bytes.bin'), Buffer.from([0, 1, 2, 3]));
  const suffix = await api('/file?path=bytes.bin', { headers: { Range: 'bytes=-2' } });
  expect(suffix.status).toBe(206);
  expect([...new Uint8Array(await suffix.arrayBuffer())]).toEqual([2, 3]);
  expect(suffix.headers.get('Content-Disposition')).toContain('attachment');
  for (const [range, expected] of [['bytes=1-', [1, 2, 3]], ['bytes=0-99', [0, 1, 2, 3]]] as const) {
    const result = await api('/file?path=bytes.bin', { headers: { Range: range } });
    expect(result.status).toBe(206);
    expect([...new Uint8Array(await result.arrayBuffer())]).toEqual([...expected]);
  }
  expect((await api('/file?path=bytes.bin', { headers: { Range: 'bytes=3-2' } })).status).toBe(416);
  const bytes = Buffer.from('0123456789abcdefghijklmnopqrstuvwxyz');
  await writeFile(path.join(root, 'sample.bin'), bytes);
  const response = await api('/file?path=sample.bin', { headers: { Range: 'bytes=0-9' } });
  expect(response.status).toBe(206);
  expect(response.headers.get('Content-Range')).toBe(`bytes 0-9/${bytes.length}`);
  expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes.subarray(0, 10));
  expect((await api('/file?path=sample.bin', { headers: { Range: 'bytes=99999999-' } })).status).toBe(416);
  expect((await api('/file?path=bytes.bin&format=text')).status).toBe(400);
  await writeFile(path.join(root, 'empty.txt'), '');
  expect(await (await api('/file?path=empty.txt')).text()).toBe('');
  expect((await api('/file?path=empty.txt', { headers: { Range: 'bytes=0-' } })).status).toBe(416);
  expect((await api('/file?path=missing')).status).toBe(404);
  expect((await api('/file?path=.')).status).toBe(400);
});

test('invalid uploads are rejected as client input without adding material', async () => {
  const before = await (await api('/files')).json();
  const response = await api('/imports', json('POST', { metadata: {} }));
  expect(response.status).toBe(400);
  const empty = new FormData();
  empty.set('metadata', JSON.stringify({ target: '' }));
  expect((await api('/imports', { method: 'POST', body: empty })).status).toBe(400);
  const unnamed = await api('/imports', {
    method: 'POST',
    headers: { 'content-type': 'multipart/form-data; boundary=import-test' },
    body: [
      '--import-test', 'Content-Disposition: form-data; name="metadata"', '', '{"target":""}',
      '--import-test', 'Content-Disposition: form-data; name="files"',
      'Content-Type: application/octet-stream', '', 'unnamed file', '--import-test--', '',
    ].join('\r\n'),
  });
  expect(unnamed.status).toBe(400);
  const repeated = new FormData();
  repeated.set('metadata', JSON.stringify({ target: '' }));
  repeated.append('files', new Blob(['first']), 'same.txt');
  repeated.append('files', new Blob(['second']), 'same.txt');
  expect((await api('/imports', { method: 'POST', body: repeated })).status).toBe(409);
  expect(await (await api('/files')).json()).toEqual(before);
});

test('file paths reject escapes while exposing ordinary filesystem files', async () => {
  const root = workspace.directory;
  await writeFile(path.join(root, 'external.custom'), 'external');
  await symlink(path.join(server.dataDir, 'pi'), path.join(root, 'escape'), process.platform === 'win32' ? 'junction' : 'dir');
  expect(await (await api('/files')).json()).toContainEqual(expect.objectContaining({ name: 'external.custom' }));
  for (const candidate of ['../outside.txt', 'C:\\secret', 'escape/auth.json', 'a:stream', 'NUL.txt']) {
    const response = await api(`/file?path=${encodeURIComponent(candidate)}`);
    expect([400, 403]).toContain(response.status);
  }
});

test.each(['', 'notes'])('single-file imports into "%s" preserve names and keep existing content on a name collision', async target => {
  if (target) await mkdir(path.join(workspace.directory, target));
  async function upload(text: string) {
    const form = new FormData();
    form.set('metadata', JSON.stringify({ target }));
    form.append('files', new Blob([text]), 'paper.tex');
    const response = await api('/imports', { method: 'POST', body: form });
    expect(response.status).toBe(201);
    return response.json();
  }
  const prefix = target ? `${target}/` : '';
  expect(await upload('original')).toMatchObject({ path: `${prefix}paper.tex`, bytes: 8 });
  expect(await upload('new')).toMatchObject({ path: `${prefix}paper (1).tex`, bytes: 3 });
  expect(await (await api(`/file?path=${prefix}paper.tex`)).text()).toBe('original');
  expect(await (await api(`/file?path=${prefix}paper%20(1).tex`)).text()).toBe('new');
});

test.each([false, true])('concurrent imports preserve each upload in a fresh destination (folder=%s)', async folder => {
  const paths = await Promise.all(['first', 'second'].map(async text => {
    const form = new FormData();
    form.set('metadata', JSON.stringify({ target: 'incoming/papers', ...(folder && { folderName: 'paper' }) }));
    form.append('files', new Blob([text]), 'note.md');
    const response = await api('/imports', { method: 'POST', body: form });
    expect(response.status).toBe(201);
    const { path: destination } = await response.json();
    const filename = folder ? destination + '/note.md' : destination;
    expect(await (await api('/file?path=' + encodeURIComponent(filename))).text()).toBe(text);
    return destination;
  }));
  expect(new Set(paths).size).toBe(2);
});

test('batch imports without a directory name group their files under the returned path', async () => {
  const form = new FormData();
  form.set('metadata', JSON.stringify({ target: '' }));
  form.append('files', new Blob(['main']), 'main.tex');
  form.append('files', new Blob(['section']), 'sections/body.tex');
  const response = await api('/imports', { method: 'POST', body: form });
  expect(response.status).toBe(201);
  const result = await response.json();
  expect(result.path).toBeTruthy();
  for (const [name, text] of [['main.tex', 'main'], ['sections/body.tex', 'section']])
    expect(await (await api(`/file?path=${result.path}/${name}`)).text()).toBe(text);
});

test('imports preserve directories and existing material and reject paths outside the workspace', async () => {
  function upload(name = 'source', filename = 'sections/body.tex') {
    const form = new FormData();
    form.set('metadata', JSON.stringify({ target: '', folderName: name }));
    form.append('files', new Blob(['\\input{sections/body.tex}']), 'main.tex');
    form.append('files', new Blob(['alpha']), filename);
    return api('/imports', { method: 'POST', body: form });
  }
  expect((await upload()).status).toBe(201);
  expect(await (await api('/file?path=source/sections/body.tex&format=text')).json()).toMatchObject({ text: 'alpha' });
  expect(await (await upload()).json()).toMatchObject({ path: 'source (1)' });
  expect((await upload('batch', '../escape.txt')).status).toBe(400);
  expect(await (await api('/files')).json()).not.toContainEqual(expect.objectContaining({ name: 'batch' }));
});
