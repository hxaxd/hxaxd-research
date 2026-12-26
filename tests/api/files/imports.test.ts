import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from 'vitest';
import { json } from '../../support/workbench-server.mjs';
import { createWorkspace, limits } from './fixture';

test('uploads enforce per-file and combined size limits and accept an upload at both limits', async () => {
  const { api } = await createWorkspace();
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

test('batch imports accept the configured file count and reject larger batches without saving files', async () => {
  const { api } = await createWorkspace();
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

test('invalid uploads are rejected as client input without adding material', async () => {
  const { api } = await createWorkspace();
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

test.each(['', 'notes'])('single-file imports into "%s" preserve names and keep existing content on a name collision', async target => {
  const { workspace, api } = await createWorkspace();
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
  const { api } = await createWorkspace();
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
  const { api } = await createWorkspace();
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
  const { api } = await createWorkspace();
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
