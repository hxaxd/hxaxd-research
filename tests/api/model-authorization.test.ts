import { randomUUID } from 'node:crypto';
import { get } from 'node:http';
import { expect, test } from 'vitest';
import { providerWorkbench } from '../support/provider-workbench';
import { json } from '../support/workbench-server.mjs';
import { cancel, connect, disconnect, login, openCallback, state, submit } from '../support/chatgpt-authorization';

test('a malformed loopback request returns 400 and leaves authorization available', async () => {
  const app = await providerWorkbench();
  const { callback } = await login(app);
  const status = await new Promise<number | undefined>((resolve, reject) => {
    get({ hostname: callback.hostname, port: callback.port, path: '//%', signal: AbortSignal.timeout(5000) }, response => {
      response.resume();
      resolve(response.statusCode);
    }).on('error', reject);
  });
  expect(status).toBe(400);
  expect(await openCallback(callback)).toBe(200);
  await expect.poll(async () => (await state(app)).authorization.status).toBe('connected');
});

test.each(['browser', 'manual'])('ChatGPT %s callback connects, survives reload and disconnects without exposing credentials', async method => {
  const app = await providerWorkbench();
  const { id, callback } = await login(app);
  const unrelated = new URL(callback);
  unrelated.searchParams.set('state', 'unrelated');
  expect(await openCallback(unrelated)).toBe(400);
  if (method === 'browser') expect(await openCallback(callback)).toBe(200);
  else expect((await submit(app, id, callback)).status).toBe(200);
  await expect.poll(async () => (await state(app)).authorization.status).toBe('connected');
  expect((await state(app)).authorization.providerId).toBe('openai');
  expect(await (await app.api('/speech')).json()).toMatchObject({
    activeId: 'chatgpt', chatgpt: { connected: true },
  });
  expect(JSON.stringify(await state(app))).not.toContain('private-');
  const models = await (await app.api('/models')).json();
  expect(models.models).toContainEqual(expect.objectContaining({ id: 'openai/gpt-6-luna', name: '账号可用模型' }));
  expect(models.models).not.toContainEqual(expect.objectContaining({ id: 'openai/not-in-sdk' }));
  await app.restart();
  expect((await state(app)).providers).toContainEqual(expect.objectContaining({ id: 'openai', subscription: true, connected: true }));
  await disconnect(app);
  expect(await (await app.api('/speech')).json()).toMatchObject({
    activeId: null, chatgpt: { connected: false },
  });
  expect((await state(app)).providers).not.toContainEqual(expect.objectContaining({ id: 'openai' }));
});

test('an existing ChatGPT connection can authorize again using its registered client', async () => {
  const app = await providerWorkbench();
  const first = await login(app);
  await openCallback(first.callback);
  await expect.poll(async () => (await state(app)).authorization.status).toBe('connected');
  await app.restart();
  expect((await (await app.api('/models')).json()).models).toContainEqual(expect.objectContaining({ id: 'openai/gpt-6-luna' }));
  const second = await login(app, { catalog: () => Response.json({ models: [
    { slug: 'gpt-6.2-astra', display_name: 'GPT 6.2 Astra', visibility: 'list' },
  ] }) });
  second.callback.searchParams.delete('client_id');
  expect(await openCallback(second.callback)).toBe(200);
  await expect.poll(async () => (await state(app)).authorization.status).toBe('connected');
  const models = await (await app.api('/models')).json();
  expect(models.models.map((model: { id: string }) => model.id)).toEqual(['openai/gpt-6.2-astra']);
  await app.restart();
  expect((await state(app)).providers).toContainEqual(expect.objectContaining({ id: 'openai', subscription: true, connected: true }));
  await disconnect(app);
  expect((await (await app.api('/models')).json()).models).toEqual([]);
});

test.each([
  { options: { tokenStatus: 403, tokenError: 'unsupported_country_region_territory' }, reason: 'unsupported region' },
  { options: { tokenStatus: 403, tokenError: 'access_denied' }, reason: 'upstream refusal' },
  { options: { tokenStatus: 503 }, reason: 'token exchange' },
  { options: { networkFailure: true }, reason: 'network connection' },
  { options: { scope: 'openid profile email' }, reason: 'missing model scope' },
])('unsuccessful authorization ($reason) leaves the provider disconnected and allows retry', async ({ options }) => {
  const app = await providerWorkbench();
  const first = await login(app, options);
  await openCallback(first.callback);
  await expect.poll(async () => (await state(app)).authorization.status).toBe('failed');
  expect((await state(app)).authorization.error).toBeTruthy();
  if (options.tokenStatus) expect((await state(app)).authorization.error).toContain(String(options.tokenStatus));
  if (options.tokenError) expect((await state(app)).authorization.error).toContain(options.tokenError);
  if (options.networkFailure) expect((await state(app)).authorization.error).toContain('网络与代理');
  expect((await state(app)).providers).not.toContainEqual(expect.objectContaining({ id: 'openai' }));
  const retry = await login(app);
  await openCallback(retry.callback);
  await expect.poll(async () => (await state(app)).authorization.status).toBe('connected');
});

test('denying ChatGPT authorization reports the refusal and allows a new attempt', async () => {
  const app = await providerWorkbench();
  const first = await login(app);
  first.callback.searchParams.delete('code');
  first.callback.searchParams.set('error', 'access_denied');
  expect(await openCallback(first.callback)).toBe(400);
  await expect.poll(async () => (await state(app)).authorization.status).toBe('failed');
  expect((await state(app)).authorization.error).toContain('access_denied');
  expect((await state(app)).providers).not.toContainEqual(expect.objectContaining({ id: 'openai' }));
  const retry = await login(app);
  await openCallback(retry.callback);
  await expect.poll(async () => (await state(app)).authorization.status).toBe('connected');
});

test('competing authorization is rejected, cancellation permits retry, and invalid identity does not connect', async () => {
  const app = await providerWorkbench();
  const first = await login(app);
  expect((await connect(app, { id: first.id })).status).toBe(200);
  expect((await connect(app, { id: randomUUID() })).status).toBe(409);
  expect((await cancel(app, first.id)).status).toBe(200);
  expect((await state(app)).authorization.status).toBe('cancelled');
  const invalid = await login(app, { invalidNonce: true });
  expect(await openCallback(invalid.callback)).toBe(200);
  await expect.poll(async () => (await state(app)).authorization.status).toBe('failed');
  expect((await state(app)).authorization.error).toContain('身份令牌');
  expect((await state(app)).providers).not.toContainEqual(expect.objectContaining({ id: 'openai' }));
});

test('authorization callbacks and cancellation reject attempts that are not awaiting a response', async () => {
  const app = await providerWorkbench();
  const id = randomUUID();
  expect((await cancel(app, id)).status).toBe(409);
  expect((await submit(app, id, 'http://127.0.0.1:1455/auth/callback?code=x')).status).toBe(409);
  expect((await connect(app, {})).status).toBe(400);
  expect((await state(app)).authorization).toBeNull();
});

test('an empty installation lists available authorization methods without registering connections', async () => {
  const app = await providerWorkbench();
  expect(await state(app)).toMatchObject({
    providers: [], connections: [], authorization: null,
    authorizationProviders: expect.arrayContaining([{ id: 'openai', name: 'ChatGPT', capabilities: ['text', 'speech'] }]),
  });
  expect((await connect(app, { id: randomUUID() }, 'unknown')).status).toBe(404);
  expect((await state(app)).authorization).toBeNull();
});

test('adding and removing account authorization preserves a selected API speech connection', async () => {
  const app = await providerWorkbench();
  const created = await app.api('/speech/connections', json('POST', {
    name: 'API speech', baseUrl: 'https://api.example.com/v1', protocol: 'file', model: 'transcribe',
  }));
  const { activeId } = await created.json();
  const { callback } = await login(app);
  await openCallback(callback);
  await expect.poll(async () => (await state(app)).authorization.status).toBe('connected');
  expect(await (await app.api('/speech')).json()).toMatchObject({
    activeId, chatgpt: { connected: true },
  });
  await disconnect(app);
  expect(await (await app.api('/speech')).json()).toMatchObject({
    activeId, chatgpt: { connected: false },
  });
});
