import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from 'vitest';
import { json } from '../../support/workbench-server.mjs';
import { createWorkspace, expectFileError, limits, materialFile } from './fixture';

test('raw and preview requests both require an existing workspace', async () => {
  const { server } = await createWorkspace();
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

test('text previews have a separate limit from editing and raw downloads', async () => {
  const { workspace, api } = await createWorkspace();
  const root = workspace.directory;
  const preview = 'a'.repeat(limits.previewBytes);
  const atLimit = preview + 'b'.repeat(limits.textBytes - limits.previewBytes);
  await writeFile(path.join(root, 'note.txt'), atLimit);
  expect(await (await api('/file?path=note.txt&format=text')).json()).toMatchObject({ text: preview, truncated: true });
  expect(await (await api('/file?path=note.txt&format=text&full=1')).json()).toMatchObject({ text: atLimit, truncated: false });
  const large = 'c'.repeat(limits.textBytes + 1);
  await writeFile(path.join(root, 'large.txt'), large);
  expect((await api('/file?path=large.txt&format=text')).status).toBe(413);
  expect((await api('/file?path=large.txt&format=text&full=1')).status).toBe(413);
  expect(await (await api('/file?path=large.txt')).text()).toBe(large);
});

test('text previews never cut a UTF-8 character in half', async () => {
  const { workspace, api } = await createWorkspace();
  const prefix = '中'.repeat(9) + 'ab';
  const text = prefix + '文末';
  await writeFile(path.join(workspace.directory, 'chinese.txt'), text);
  const response = await api('/file?path=chinese.txt&format=text');
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ text: prefix, truncated: true, size: Buffer.byteLength(text) });
});

test('text saves check the disk modification time and can explicitly overwrite a conflict', async () => {
  const { workspace, api } = await createWorkspace();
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

test('a draft can cross the preview limit and keep all its text on the next save', async () => {
  const { workspace, api } = await createWorkspace();
  const file = 'draft.txt';
  const resource = materialFile(file) + '&format=text';
  const prefix = '\uFEFF' + '例'.repeat(8) + 'ab';
  await writeFile(path.join(workspace.directory, file), prefix);
  const save = (text: string, expectedMtimeMs: number) => api('/file', json('PUT', { path: file, text, expectedMtimeMs }));
  const initial = await (await api(resource)).json();
  expect((await save(prefix + '甲', initial.mtimeMs)).status).toBe(200);
  expect(await (await api(resource)).json()).toMatchObject({ text: prefix, truncated: true });
  const full = await (await api(resource + '&full=1')).json();
  expect(full).toMatchObject({ text: prefix + '甲', truncated: false });
  expect((await save(full.text + '乙', full.mtimeMs)).status).toBe(200);
  expect(await readFile(path.join(workspace.directory, file), 'utf8')).toBe(prefix + '甲乙');
});

test('saving text does not replace binary files, PDFs, images or files beyond the text limit', async () => {
  const { workspace, api } = await createWorkspace();
  for (const [name, contents, status, code] of [
    ['binary.bin', Buffer.concat([Buffer.alloc(limits.previewBytes, 65), Buffer.from([255])]), 400, 'binary_file'],
    ['drawing.svg', '<svg/>', 400, 'binary_file'],
    ['paper.pdf', '%PDF-1.5', 400, 'binary_file'],
    ['large.txt', 'x'.repeat(limits.textBytes + 1), 413, 'too_large'],
  ] as const) {
    await writeFile(path.join(workspace.directory, name), contents);
    const result = await api('/file', json('PUT', { path: name, text: 'replacement', force: true }));
    await expectFileError(result, status, code);
    expect(Buffer.from(await (await api(materialFile(name))).arrayBuffer())).toEqual(Buffer.from(contents));
  }
});

test('HTML previews serve the document and its relative assets', async () => {
  const { workspace, api } = await createWorkspace();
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

test('file downloads support byte ranges and empty files; binary content cannot be read as text', async () => {
  const { workspace, api } = await createWorkspace();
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
