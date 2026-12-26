import { randomUUID } from 'node:crypto';
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { request } from 'undici';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { json, startWorkbenchServer } from '../support/workbench-server.mjs';

let server: Awaited<ReturnType<typeof startWorkbenchServer>>;
let base: string;
beforeAll(async () => {
  server = await startWorkbenchServer({ network: { allowedOrigins: ['https://approved.example/path'] } });
  base = server.origin;
}, 35_000);
afterAll(async () => { await server?.close(); });

test('the HTTP interface publishes its OpenAPI document at the documented address', async () => {
  const response = await request(`${base}/api/openapi`, { signal: AbortSignal.timeout(15_000) });
  expect(response.statusCode).toBe(200);
  const document = await response.body.json() as { paths: Record<string, object> };
  if (process.env.WORKBENCH_TEST_PATHS) await writeFile(process.env.WORKBENCH_TEST_PATHS, JSON.stringify(document.paths));
  expect(document.paths['/api/workspaces']).toHaveProperty('post');
  expect(Object.keys(document.paths['/api/workspaces/{workspaceId}/file']).sort()).toEqual(['delete', 'get', 'patch', 'put']);
  expect(document.paths['/api/workspaces/{workspaceId}/file']).toHaveProperty('get.responses.200.content.application/json.schema.properties.mtimeMs');
  expect(document.paths['/api/workspaces/{workspaceId}/files']).toHaveProperty('post.requestBody.content.application/json.schema.properties.kind.default', 'directory');
  expect(Object.keys(document.paths['/api/settings/skills']).sort()).toEqual(['delete', 'get', 'patch']);
  expect(document.paths['/api/workspaces/{workspaceId}/memory']).toBeUndefined();
  const conversation = '/api/workspaces/{workspaceId}/conversations/{conversationId}';
  expect(document.paths[conversation]).toHaveProperty('delete.responses.200.content.application/json.schema.properties.id');
  expect(document.paths[conversation]).toHaveProperty('get.responses.200.content.application/json.schema.properties.contextUsage.properties.percent');
  expect(document.paths[conversation]).toHaveProperty('get.responses.200.content.application/json.schema.properties.compacting');
  expect(document.paths[conversation + '/compact']).toHaveProperty('post.requestBody.content.application/json.schema.properties.instructions.maxLength', 4000);
  expect(document.paths[conversation + '/compact']).toHaveProperty('post.responses.200.content.application/json.schema.properties.firstKeptEntryId');
  expect(document.paths[conversation + '/messages']).toHaveProperty('post.requestBody.content.application/json.schema.properties.attachments.maxItems', 8);
  expect(document.paths[conversation + '/messages']).toHaveProperty('post.requestBody.content.application/json.schema.properties.clips.items.properties.mimeType.enum',
    ['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
  expect(document.paths['/api/models']).toHaveProperty('get.responses.200.content.application/json.schema.properties.models.items.properties.contextWindow');
});

test('the standalone web manifest serves its icons without installing a service worker', async () => {
  const manifest = await fetch(`${base}/manifest.webmanifest`);
  expect(manifest.status).toBe(200);
  expect(manifest.headers.get('content-type')).toContain('application/manifest+json');
  const icons = [
    { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
  ];
  expect(await manifest.json()).toMatchObject({ name: 'hxaxd-research', display: 'standalone', start_url: '/', icons });
  for (const icon of [...icons, { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' }]) {
    const response = await fetch(base + icon.src);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain(icon.type);
    if (icon.type === 'image/png') {
      const bytes = Buffer.from(await response.arrayBuffer());
      expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
      expect(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`).toBe(icon.sizes);
    } else expect(await response.text()).toContain('<svg');
  }
  const entry = await (await fetch(base)).text();
  expect(entry).toMatch(/<link rel="manifest" href="\/manifest\.webmanifest"/);
  expect(entry).not.toMatch(/serviceWorker\s*\.\s*register\s*\(/);
  expect((await fetch(`${base}/sw.js`)).status).toBe(404);
  expect((await fetch(`${base}/service-worker.js`)).status).toBe(404);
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
  for (const origin of ['http://evil.example', 'null', 'http://[malformed', 'file://localhost']) {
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

async function checkWrite(origin: string, headers: Record<string, string>, status: number, endpoint = base) {
  const response = await request(`${endpoint}/api/workspaces`, {
    method: 'POST', signal: AbortSignal.timeout(15_000),
    headers: { 'Content-Type': 'application/json', Origin: origin, ...headers },
    body: JSON.stringify({ id: randomUUID(), name: 'Origin check' }),
  });
  const body = await response.body.json();
  expect(response.statusCode, JSON.stringify({ origin, headers, body })).toBe(status);
  if (status === 403) expect(body).toMatchObject({ error: { code: 'invalid_origin' } });
}

test('local same-origin writes and explicit allowlist work without trusting forwarded headers', async () => {
  for (const host of ['192.168.1.20:8642', '10.0.1.2', '172.31.1.2', '[fd12::1]', '[fe80::1]', 'study.local']) {
    await checkWrite(`http://${host}`, { Host: host }, 201);
  }
  const lan = { Host: '192.168.1.20:8642' };
  for (const origin of ['http://192.168.1.21:8642', 'https://192.168.1.20:8642', 'http://192.168.1.20']) {
    await checkWrite(origin, lan, 403);
  }
  await checkWrite('http://172.32.1.2', { Host: '172.32.1.2' }, 403);
  await checkWrite('http://public.example', { Host: 'public.example' }, 403);
  await checkWrite('https://approved.example', lan, 201);
  await checkWrite('http://approved.example', lan, 403);
  await checkWrite('https://192.168.1.20:8642', {
    'X-Forwarded-Proto': 'https', 'X-Forwarded-Host': '192.168.1.20:8642',
  }, 403);
});

test('a trusted reverse proxy uses the first forwarded protocol and host for strict same-origin matching', { timeout: 45_000 }, async () => {
  const proxy = await startWorkbenchServer({ network: { trustProxy: true } });
  try {
    const headers = {
      'X-Forwarded-Proto': ' HTTPS , http', 'X-Forwarded-Host': ' research.example:8443 , internal.example',
    };
    await checkWrite('https://research.example:8443', headers, 201, proxy.origin);
    for (const origin of ['http://research.example:8443', 'https://research.example', 'https://internal.example', 'null']) {
      await checkWrite(origin, headers, 403, proxy.origin);
    }
    await checkWrite('http://public.example', { Host: 'public.example' }, 201, proxy.origin);
    await checkWrite('http://public.example', { Host: 'public.example', 'X-Forwarded-Proto': 'ftp' }, 403, proxy.origin);
  } finally {
    await proxy.close();
  }
});
