import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from 'vitest';

import { startModelServer } from '../support/model-server';
import { holdProviderRequest, providerWorkbench } from '../support/provider-workbench';
import { json } from '../support/workbench-server.mjs';
import { login, openCallback, state } from '../support/chatgpt-authorization';

test('the catalog and speech services use only workbench credentials and explicit connections', async () => {
  const app = await providerWorkbench({}, { OPENROUTER_API_KEY: 'host-only', DEEPSEEK_API_KEY: 'host-only' });
  const local = { baseUrl: 'http://127.0.0.1:9000/v1', api: 'openai-completions',
    apiKey: '$OPENROUTER_API_KEY', models: [{ id: 'chosen-model' }] };
  await writeFile(path.join(app.piDir, 'models.json'), JSON.stringify({ providers: { explicit: local } }));
  const result = await (await app.api('/models')).json();
  expect(result.models.map((model: { id: string }) => model.id)).toEqual(['explicit/chosen-model']);
  const providers = await (await app.api('/model-providers')).json();
  expect(providers.providers.map((provider: { id: string }) => provider.id)).toEqual(['explicit']);
  const speech = await (await app.api('/speech')).json();
  expect(speech.registeredInputs).toEqual([]);
  expect(speech.synthesisProviders).toEqual([]);
});

test('editing or deleting a connection requires a stored provider with that ID', async () => {
  const app = await providerWorkbench();
  const config = path.join(app.piDir, 'models.json');
  const original = '{"providers":{}}\n';
  await writeFile(config, original);
  for (const id of ['constructor', '__proto__']) {
    const url = `/model-providers/connections/${id}`;
    const updated = await app.api(url, json('PATCH', {
      baseUrl: 'http://127.0.0.1:1/v1', api: 'openai-completions', models: [{ id: 'example' }],
    }));
    const removed = await app.api(url, { method: 'DELETE' });
    for (const response of [updated, removed]) {
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({ error: { code: 'model_connection_missing' } });
    }
  }
  expect(await readFile(config, 'utf8')).toBe(original);
});

test('a failed account catalog leaves other configured providers usable', async () => {
  const app = await providerWorkbench();
  const server = await startModelServer();
  try {
    await writeFile(path.join(app.piDir, 'models.json'), JSON.stringify(server.config));
    const { callback } = await login(app, { catalog: () => new Response(null, { status: 503 }) });
    await openCallback(callback);
    await expect.poll(async () => (await state(app)).authorization.status).toBe('connected');
    const result = await (await app.api('/models')).json();
    expect(result.models).toContainEqual(expect.objectContaining({ id: 'test/test-model' }));
    expect(result.issues).toContainEqual({ provider: 'openai', message: expect.stringContaining('503') });
  } finally { await server.close(); }
});

test('the subscription catalog lists visible models and shares only successful responses until refresh', async () => {
  const app = await providerWorkbench();
  let attempts = 0;
  let status = 503;
  let name = 'GPT-6.3-Astra';
  const { callback } = await login(app, { catalog: async () => {
    attempts++;
    await new Promise(resolve => setTimeout(resolve, 25));
    return status !== 200 ? new Response(null, { status }) : Response.json({ models: [
      { slug: 'gpt-6.3-astra', display_name: name, visibility: 'list' },
      { slug: 'gpt-6.2-astra', display_name: 'GPT 6.2 Astra', visibility: 'hidden' },
    ] });
  } });
  await openCallback(callback);
  await expect.poll(async () => (await state(app)).authorization.status).toBe('connected');
  const list = async (refresh = false) => (await app.api('/models', { headers: refresh ? { 'Cache-Control': 'no-cache' } : undefined })).json();

  const failed = await list();
  expect(failed.issues).toContainEqual({ provider: 'openai', message: expect.stringContaining('503') });
  status = 200;
  const [first, second] = await Promise.all([list(), list()]);
  const model = { id: 'openai/gpt-6.3-astra', name, provider: 'openai', input: ['text', 'image'], contextWindow: 272000, thinkingLevels: ['low', 'medium', 'high', 'xhigh', 'max'] };
  expect(first).toEqual({ models: [model], issues: [] });
  expect(second).toEqual(first);
  name = '更新后的订阅目录';
  expect(await list()).toEqual(first);
  expect(attempts).toBe(2);
  expect((await list(true)).models).toEqual([{ ...model, name }]);
  expect(attempts).toBe(3);
});

test('cancelling a model list caller does not poison the shared catalog or its next refresh', async () => {
  const app = await providerWorkbench();
  const started = Promise.withResolvers<void>();
  const upstream = Promise.withResolvers<Response>();
  let recovered = false;
  const { callback } = await login(app, { catalog: () => {
    if (recovered) return Response.json({ models: [{ slug: 'gpt-6-luna', display_name: 'Recovered', visibility: 'list' }] });
    started.resolve();
    return upstream.promise;
  } });
  await openCallback(callback);
  await expect.poll(async () => (await state(app)).authorization.status).toBe('connected');
  const controller = new AbortController();
  const cancelled = app.api('/models', { signal: controller.signal });
  try {
    await started.promise;
    controller.abort();
    await expect(cancelled).rejects.toMatchObject({ name: 'AbortError' });

    const refresh = app.api('/models', { headers: { 'Cache-Control': 'no-cache' } });
    upstream.resolve(new Response(null, { status: 503 }));
    expect((await (await refresh).json()).issues).toContainEqual({ provider: 'openai', message: expect.stringContaining('503') });
    recovered = true;
    expect((await (await app.api('/models')).json()).models).toContainEqual(expect.objectContaining({ name: 'Recovered' }));
  } finally {
    upstream.resolve(new Response(null, { status: 503 }));
  }
});

test('a compatible GPT 6.2 connection inherits image input and supported reasoning levels', async () => {
  const app = await providerWorkbench();
  const ids = ['gpt-6.2-sol', 'gpt-6.2-astra'];
  const created = await app.api('/model-providers/connections', json('POST', {
    api: 'openai-responses', baseUrl: 'http://127.0.0.1:9000/v1', models: ids.map(id => ({ id })),
  }));
  expect(created.status).toBe(200);
  const { connections: [connection] } = await created.json();
  expect(connection.models).toEqual(ids.map(id => expect.objectContaining({ id, recognized: true,
    vision: true, reasoning: true, contextWindow: expect.any(Number), maxTokens: expect.any(Number) })));
  expect((await (await app.api('/models')).json()).models).toEqual(ids.map(id => expect.objectContaining({
    id: `${connection.id}/${id}`, input: ['text', 'image'], thinkingLevels: ['low', 'medium', 'high', 'xhigh', 'max'],
  })));
});

test('malformed model configuration is reported through the catalog without replacing the file', async () => {
  const app = await providerWorkbench();
  const config = path.join(app.piDir, 'models.json');
  await writeFile(config, '{invalid');
  const result = await (await app.api('/models')).json();
  expect(result.models).toEqual([]);
  expect(result.issues).toContainEqual({ provider: 'configuration', message: expect.any(String) });
  expect((await app.api('/model-providers')).status).toBe(422);
  expect(await readFile(config, 'utf8')).toBe('{invalid');
});

test('an API-configured text service inherits known model capabilities and can answer after reload', async () => {
  const app = await providerWorkbench();
  const server = await startModelServer();
  try {
    const input = { name: '文字服务', api: 'openai-completions', baseUrl: server.config.providers.test.baseUrl,
      key: 'private-service-key', models: [{ id: 'gpt-6-luna' }] };
    const created = await app.api('/model-providers/connections', json('POST', input));
    expect(created.status).toBe(200);
    const result = await created.json();
    expect(JSON.stringify(result)).not.toContain('private-service-key');
    const saved = result.connections.find((item: { name: string }) => item.name === input.name);
    expect(saved.models[0]).toMatchObject({ id: 'gpt-6-luna', recognized: true, contextWindow: expect.any(Number), maxTokens: expect.any(Number) });
    expect(saved.models[0].contextWindow).toBeGreaterThan(0);
    await app.restart();
    const model = `${saved.id}/gpt-6-luna`;
    expect((await (await app.api('/models')).json()).models).toContainEqual(expect.objectContaining({ id: model, thinkingLevels: expect.arrayContaining(['high']) }));
    const id = randomUUID();
    const workspace = await app.createWorkspace();
    const conversations = workspace.resource + '/conversations';
    const conversationUrl = conversations + '/' + id;
    expect((await app.api(conversations, json('POST', { id, name: '讨论' }))).status).toBe(201);

    expect((await app.api(conversationUrl + '/messages', json('POST', { id: randomUUID(), text: '[REASONING]', model, thinkingLevel: 'high' }))).status).toBe(202);
    await expect.poll(async () => (await (await app.api(conversationUrl)).json()).run?.status).toBe('completed');
    expect(JSON.parse((await (await app.api(conversationUrl)).json()).messages.at(-1).text)).toEqual({ reasoning: 'high' });
  } finally { await server.close(); }
});

test('model information can be corrected and reset without losing connection credentials', async () => {
  const app = await providerWorkbench();
  const input = { api: 'openai-completions', baseUrl: 'http://localhost:9000/v1', key: 'retained-secret',
    models: [{ id: 'gpt-6-luna' }, { id: 'unknown-model' }] };
  const created = (await (await app.api('/model-providers/connections', json('POST', input))).json()).connections[0];
  const automatic = created.models[0];
  expect(created.models[1]).toMatchObject({ recognized: false, customized: false });
  expect(created.models[1]).not.toHaveProperty('contextWindow');
  expect(created.models[1]).not.toHaveProperty('vision');

  const corrected = await app.api('/model-providers/connections/' + created.id, json('PATCH', { ...input, key: '', models: [
    { id: 'gpt-6-luna', contextWindow: 8000, maxTokens: 1000, vision: false, reasoning: false },
    { id: 'unknown-model', contextWindow: 9000, maxTokens: 2000, vision: true },
  ] }));
  expect(corrected.status).toBe(200);
  expect((await corrected.json()).connections[0].models).toContainEqual(expect.objectContaining({ id: 'gpt-6-luna', contextWindow: 8000, vision: false, customized: true }));
  await app.restart();
  const reset = await app.api('/model-providers/connections/' + created.id, json('PATCH', { ...input, key: '',
    models: input.models.map(model => ({ ...model, reset: true })),
  }));
  expect(reset.status).toBe(200);
  const restored = (await reset.json()).connections[0].models;
  expect(restored[0]).toMatchObject({ contextWindow: automatic.contextWindow, maxTokens: automatic.maxTokens, vision: automatic.vision, reasoning: automatic.reasoning, customized: false });
  expect(restored[1]).not.toHaveProperty('contextWindow');
  expect(restored[1]).not.toHaveProperty('vision');
  const stored = JSON.parse(await readFile(path.join(app.piDir, 'models.json'), 'utf8'));
  expect(stored.providers[created.id].apiKey).toBe('retained-secret');
});

test('editing a service retains credentials and unrelated native settings; deleting it removes only that service', async () => {
  const app = await providerWorkbench();
  const file = path.join(app.piDir, 'models.json');
  const unrelated = { api: 'openai-completions', baseUrl: 'http://localhost:8000/v1', apiKey: 'other-key',
    models: [{ id: 'other-model', contextWindow: 9000, maxTokens: 1000, compat: { supportsStore: false } }] };
  await writeFile(file, '// User configuration\n' + JSON.stringify({ providers: { other: unrelated } }));
  const input = { name: '自定义', api: 'openai-completions', baseUrl: 'http://localhost:9000/v1',
    key: 'keep-this-key', models: [{ id: 'new-model', contextWindow: 12000, maxTokens: 2000, vision: true }] };
  const response = await app.api('/model-providers/connections', json('POST', input));
  expect(response.status).toBe(200);
  const created = (await response.json()).connections.find((item: { name: string }) => item.name === input.name);

  const updated = await app.api('/model-providers/connections/' + created.id, json('PATCH', { ...input, key: '', name: '改名' }));
  expect(updated.status).toBe(200);
  expect(JSON.stringify(await updated.json())).not.toContain('keep-this-key');
  let stored = JSON.parse(await readFile(file, 'utf8'));
  expect(stored.providers[created.id].apiKey).toBe('keep-this-key');
  expect(stored.providers.other).toEqual(unrelated);
  expect((await app.api('/model-providers/connections/' + created.id, { method: 'DELETE' })).status).toBe(200);
  stored = JSON.parse(await readFile(file, 'utf8'));
  expect(stored.providers).toEqual({ other: unrelated });
  expect((await app.api('/model-providers/connections/' + created.id, { method: 'DELETE' })).status).toBe(404);
  expect((await app.api('/model-providers/connections/' + created.id, json('PATCH', input))).status).toBe(404);
});

test('model discovery reads IDs and distinguishes catalog capabilities from unknown models', async () => {
  const app = await providerWorkbench();
  const server = await startModelServer();
  try {
    const response = await app.api('/model-providers/discover', json('POST', { api: 'openai-completions', baseUrl: server.config.providers.test.baseUrl }));
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.models).toContainEqual(expect.objectContaining({ id: 'gpt-6-luna', recognized: true, contextWindow: expect.any(Number) }));
    expect(result.models).toContainEqual(expect.objectContaining({ id: 'test-model', name: 'test-model', recognized: false }));
  } finally { await server.close(); }
});

const discoveryRequests = [
  ['/model-providers/discover', json('POST', { api: 'openai-completions', baseUrl: 'https://service.example/v1' })],
  ['/model-providers/deepseek/key', json('PUT', { key: 'test-key' })],
] as const;

test('cancelling model discovery closes the provider request before it times out', async () => {
  const app = await providerWorkbench();
  for (const [resource, init] of discoveryRequests) {
    const started = holdProviderRequest(app);
    const controller = new AbortController();
    const pending = app.api(resource, { ...init, signal: controller.signal });
    const signal = await started;
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    await expect.poll(() => signal.aborted).toBe(true);
  }
});

test('a model discovery timeout leaves DeepSeek disconnected', async () => {
  const app = await providerWorkbench({ timeouts: { modelCatalogMs: 500 } });
  for (const [resource, init] of discoveryRequests) {
    holdProviderRequest(app);
    const timedOut = await app.api(resource, init);
    expect(timedOut.status).toBe(504);
    expect(await timedOut.json()).toMatchObject({ error: { code: 'model_discovery_timeout' } });
  }
  expect((await state(app)).providers).not.toContainEqual(expect.objectContaining({ id: 'deepseek' }));
});

test('model discovery reuses saved text and speech credentials only on their origin and never returns them', async () => {
  const app = await providerWorkbench();
  const text = await app.api('/model-providers/connections', json('POST', { api: 'openai-completions', baseUrl: 'https://text.example/v1',
    key: 'text-secret', models: [{ id: 'custom-model' }] }));
  const connectionId = (await text.json()).connections[0].id;
  const speech = await app.api('/speech/connections', json('POST', { name: '语音', protocol: 'file',
    baseUrl: 'https://speech.example/v1', model: 'transcriber', key: 'speech-secret' }));
  const speechConnectionId = (await speech.json()).activeId;
  app.upstream.respond = () => Response.json({ data: [{ id: 'custom-model' }] });
  for (const [value, url, authorization] of [
    [{ connectionId, baseUrl: 'https://text.example/v2/' }, 'https://text.example/v2/models', 'Bearer text-secret'],
    [{ speechConnectionId, baseUrl: 'https://speech.example/v1' }, 'https://speech.example/v1/models', 'Bearer speech-secret'],
    [{ connectionId, baseUrl: 'https://other.example/v1' }, 'https://other.example/v1/models', null],
    [{ speechConnectionId, baseUrl: 'http://speech.example/v1' }, 'http://speech.example/v1/models', null],
    [{ connectionId, baseUrl: 'https://text.example:8443/v1', key: 'new-key' }, 'https://text.example:8443/v1/models', 'Bearer new-key'],
    [{ connectionId, baseUrl: 'https://text.example/v1', clearKey: true }, 'https://text.example/v1/models', null],
  ] as const) {
    app.requests.length = 0;
    const response = await app.api('/model-providers/discover', json('POST', { ...value, api: 'openai-completions' }));
    expect(response.status).toBe(200);
    const result = JSON.stringify(await response.json());
    expect(result).not.toMatch(/text-secret|speech-secret|new-key/);
    expect(app.requests).toHaveLength(1);
    expect(app.requests[0].url).toBe(url);
    expect(app.requests[0].headers.get('Authorization')).toBe(authorization);
  }
  const destination = await startModelServer();
  try {
    app.upstream.respond = () => Response.redirect(destination.config.providers.test.baseUrl + '/models');
    const discover = (clearKey: boolean) => app.api('/model-providers/discover', json('POST', {
      connectionId, baseUrl: 'https://text.example/v1', api: 'openai-completions', clearKey,
    }));
    expect((await discover(true)).status).toBe(200);
    expect((await discover(false)).status).toBe(502);
  } finally { await destination.close(); }
});

test('moving a saved text connection to another origin drops the old credential', async () => {
  const app = await providerWorkbench();
  const input = { api: 'openai-completions', baseUrl: 'https://text.example/v1',
    key: 'text-secret', models: [{ id: 'custom-model' }] };
  const created = await app.api('/model-providers/connections', json('POST', input));
  expect(created.status).toBe(200);
  const { id } = (await created.json()).connections[0];
  const moved = await app.api('/model-providers/connections/' + id, json('PATCH', {
    ...input, baseUrl: 'https://other.example/v1', key: '',
  }));
  expect(moved.status).toBe(200);
  const stored = await readFile(path.join(app.piDir, 'models.json'), 'utf8');
  expect(JSON.parse(stored).providers[id].baseUrl).toBe('https://other.example/v1');
  expect(stored).not.toContain('text-secret');
});

test('invalid connection inputs and failed upstream discovery do not overwrite model configuration', async () => {
  const app = await providerWorkbench();
  const file = path.join(app.piDir, 'models.json');
  const original = '{ "providers": {} }';
  await writeFile(file, original);
  for (const baseUrl of ['https://', 'file:///tmp']) {
    const invalid = { baseUrl, api: 'openai-completions' };
    expect((await app.api('/model-providers/connections', json('POST', { ...invalid, models: [{ id: 'demo' }] }))).status).toBe(400);
    expect((await app.api('/model-providers/discover', json('POST', invalid))).status).toBe(400);
  }
  expect(app.requests).toHaveLength(0);
  const input = { api: 'openai-completions', baseUrl: 'https://service.example/v1', key: 'private-key' };
  expect((await app.api('/model-providers/connections', json('POST', { ...input, models: [] }))).status).toBe(400);
  for (const result of [new Response('private-key', { status: 401 }), Response.json({ wrong: [] })]) {
    app.upstream.respond = () => result;
    const response = await app.api('/model-providers/discover', json('POST', input));
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain('private-key');
  }
  expect(await readFile(file, 'utf8')).toBe(original);
});
