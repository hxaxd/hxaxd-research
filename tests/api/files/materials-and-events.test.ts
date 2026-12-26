import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from 'vitest';
import { subscribe } from '../../support/server-events';
import { json } from '../../support/workbench-server.mjs';
import { createWorkspace, expectFileError, materialFile } from './fixture';

test('the material tree hides only the root workspace identity file', async () => {
  const { workspace, api } = await createWorkspace();
  const nested = path.join(workspace.directory, 'nested');
  await mkdir(nested);
  await writeFile(path.join(nested, 'workspace.json'), '{}');
  const paths = async (query = '') => (await (await api('/files' + query)).json()).map((entry: { path: string }) => entry.path);
  expect(await paths()).not.toContain('workspace.json');
  expect(await paths('?q=workspace.json')).toEqual(['nested/workspace.json']);
  expect((await api('/file?path=workspace.json')).status).toBe(200);
});

test('creates an empty text file without overwriting an existing path', async () => {
  const { api } = await createWorkspace();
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

test('material mutations reject workspace control paths regardless of case', async () => {
  const { workspace, api } = await createWorkspace();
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
  const { workspace, api } = await createWorkspace();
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
  const { workspace, api } = await createWorkspace();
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
  const { server, api } = await createWorkspace();
  expect((await api('/files', json('POST', { path: '材料' }))).status).toBe(201);
  expect((await api('/files', json('POST', { path: '材料/翻译' }))).status).toBe(201);
  expect((await api('/files', json('POST', { path: '材料' }))).status).toBe(409);
  expect((await api('/files', json('POST', { path: '../外部' }))).status).toBe(400);
  expect((await api('/files', json('POST', { path: '' }))).status).toBe(400);
  expect((await api('/files', json('POST', { path: '不存在/子目录' }))).status).toBe(404);
  expect((await server.api('/workspaces/' + randomUUID() + '/files', json('POST', { path: '目录' }))).status).toBe(404);
});

test('material events reconnect after the watched workspace directory is replaced', async () => {
  const { server, workspace, api } = await createWorkspace();
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]);
  const open = async () => {
    const response = await api('/events', { signal });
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

    const events = await subscribe(server.origin + '/api' + workspace.resource + '/events');
    try {
      await writeFile(path.join(workspace.directory, 'recovered.txt'), 'new workspace contents');
      expect((await events.read()).paths).toContain('recovered.txt');
    } finally { events.close(); }
  } finally { controller.abort(); }
});

test('material events reach both subscribers, skipping internal paths even after one disconnects', async () => {
  const { server, workspace } = await createWorkspace();
  const root = workspace.directory;
  const ignored = ['.pi', '.git', 'nested/node_modules', '.venv', 'nested/__pycache__'];
  for (const directory of ignored) await mkdir(path.join(root, directory), { recursive: true });
  const url = server.origin + '/api' + workspace.resource + '/events';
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

test('file paths reject escapes while exposing ordinary filesystem files', async () => {
  const { server, workspace, api } = await createWorkspace();
  const root = workspace.directory;
  await writeFile(path.join(root, 'external.custom'), 'external');
  await symlink(path.join(server.dataDir, 'pi'), path.join(root, 'escape'), process.platform === 'win32' ? 'junction' : 'dir');
  expect(await (await api('/files')).json()).toContainEqual(expect.objectContaining({ name: 'external.custom' }));
  for (const candidate of ['../outside.txt', 'C:\\secret', 'escape/auth.json', 'a:stream', 'NUL.txt']) {
    const response = await api(`/file?path=${encodeURIComponent(candidate)}`);
    expect([400, 403]).toContain(response.status);
  }
});
