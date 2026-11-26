import { randomUUID } from 'node:crypto';
import { appendFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { request } from 'undici';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { json, startWorkbenchServer } from '../support/workbench-server.mjs';

let server: Awaited<ReturnType<typeof startWorkbenchServer>>;
let base: string;
beforeAll(async () => {
  server = await startWorkbenchServer();
  base = server.origin;
}, 35_000);
afterAll(async () => { await server?.close(); });

test('the HTTP interface publishes its OpenAPI document at the documented address', async () => {
  const response = await request(`${base}/api/openapi`, { signal: AbortSignal.timeout(15_000) });
  expect(response.statusCode).toBe(200);
  const document = await response.body.json() as { paths: Record<string, unknown> };
  expect(document.paths['/api/workspaces']).toHaveProperty('post');
  expect(document.paths['/api/workspaces/{workspaceId}/file']).toHaveProperty('get');
});

test('invalid request JSON and invalid saved conversation data yield different HTTP errors', async () => {
  const workspace = await server.createWorkspace();
  const conversations = workspace.resource + '/conversations';
  const malformed = await server.api(conversations, { method: 'POST', body: '{' });
  expect(malformed.status).toBe(400);
  expect(await malformed.json()).toMatchObject({ error: { code: 'invalid_input' } });

  const id = randomUUID();
  const created = await server.api(conversations, json('POST', { id, name: 'Saved quotes' }));
  expect(created.status).toBe(201);
  const file = path.join(workspace.directory, '.pi', 'sessions', id + '.jsonl');
  const entries = (await readFile(file, 'utf8')).trimEnd().split('\n').map(line => JSON.parse(line));
  await appendFile(file, JSON.stringify({
    type: 'custom_message', id: 'efdcba98', parentId: entries.at(-1).id,
    timestamp: new Date().toISOString(), customType: 'reading-context',
    content: 'Saved reading context', display: false, details: { quotes: 'invalid' },
  }) + '\n');

  const snapshot = await server.api(conversations + '/' + id);
  expect(snapshot.status).toBe(500);
  expect(await snapshot.json()).toMatchObject({ error: { code: 'internal_error' } });
});

test('real workspace requests enforce their origin and return request-localized file errors', async () => {
  const name = '本机浏览器';
  const id = randomUUID();
  const create = (origin: string) => request(`${base}/api/workspaces`, {
    method: 'POST', signal: AbortSignal.timeout(15_000),
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({ id, name }),
  });
  for (const origin of ['http://evil.example', 'null', 'http://[malformed']) {
    const rejected = await create(origin);
    expect(rejected.statusCode).toBe(403);
    expect(await rejected.body.json()).toMatchObject({ error: { code: 'invalid_origin' } });
  }
  const created = await create(base);
  expect(created.statusCode).toBe(201);
  expect(await created.body.json()).toMatchObject({ id, name });

  const workspace = `${base}/api/workspaces/${id}`;
  await Promise.all([
    ['en', 'File or folder not found'],
    ['zh-CN', '文件或目录不存在'],
    ['unknown', '文件或目录不存在'],
  ].map(async ([language, message]) => {
    const options = { headers: { Cookie: `research-locale=${language}` }, signal: AbortSignal.timeout(15_000) };
    const response = await request(`${workspace}/file?path=missing.md`, options);
    expect(response.statusCode).toBe(404);
    expect(await response.body.json()).toMatchObject({ error: { code: 'file_missing', message } });
    expect(await (await request(workspace, options)).body.json()).toMatchObject({ name });
  }));

  const invalid = await request(`${workspace}/files`, {
    method: 'POST', signal: AbortSignal.timeout(15_000),
    headers: { 'Content-Type': 'application/json', Origin: base, Cookie: 'research-locale=en' },
    body: JSON.stringify({ path: '' }),
  });
  expect(invalid.statusCode).toBe(400);
  expect(await invalid.body.json()).toMatchObject({ error: { code: 'invalid_input', message: 'Invalid input' } });
});
