import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { GET as settings, PATCH as select } from '@/app/api/speech/route';
import { POST as create } from '@/app/api/speech/connections/route';
import { PATCH as updateConnection, DELETE as removeConnection } from '@/app/api/speech/connections/[id]/route';
import { PATCH as chatgptModel } from '@/app/api/speech/chatgpt/route';
import { POST as realtime } from '@/app/api/speech/realtime/route';
import { POST as transcribe } from '@/app/api/speech/transcriptions/route';
import { POST as testConnection } from '@/app/api/speech/test/route';
import { PATCH as configureSynthesis, POST as synthesize } from '@/app/api/speech/synthesis/route';
import { PUT as connectDeepseek } from '@/app/api/model-providers/deepseek/key/route';
import { DELETE as disconnectProvider } from '@/app/api/model-providers/[providerId]/route';
import { GET as models } from '@/app/api/models/route';

import { createTestApp, request, restartApp } from '../support/app';
import { cancel, login, openCallback, state as authorizationState } from '../support/chatgpt-authorization';

let app: Awaited<ReturnType<typeof createTestApp>>;
const input = { name: '本地转写', protocol: 'file', baseUrl: 'http://127.0.0.1:8000/v1/', model: 'whisper-1', key: 'sk-private' };
function update(id: string, body: object) {
  return updateConnection(request('/speech/connections/' + id, 'PATCH', body), { params: Promise.resolve({ id }) });
}
function remove(id: string) {
  return removeConnection(request('/speech/connections/' + id, 'DELETE'), { params: Promise.resolve({ id }) });
}
beforeEach(async () => { app = await createTestApp(); });
afterEach(async () => {
  try {
    const { authorization } = await authorizationState();
    if (authorization) await cancel(authorization.id);
  } finally { await app.cleanup(); }
});
async function state() { return (await settings(request('/speech'))).json(); }
async function connection(extra: object = {}) {
  const response = await create(request('/speech/connections', 'POST', { ...input, ...extra }));
  expect(response.status).toBe(200);
  return (await response.json()).activeId as string;
}
function audio(connectionId: string) {
  const form = new FormData();
  form.set('connectionId', connectionId);
  form.set('audio', new Blob(['audio'], { type: 'audio/webm' }), 'recording.webm');
  return new Request('http://localhost/api/speech/transcriptions', { method: 'POST', body: form });
}

test('an unconnected ChatGPT account cannot be selected for speech', async () => {
  expect(await state()).toMatchObject({ activeId: null, connections: [], chatgpt: { connected: false } });
  expect((await select(request('/speech', 'PATCH', { activeId: 'chatgpt' }))).status).toBe(409);
});

test('one DeepSeek credential gives the workbench chat, transcription and synthesis after a restart', async () => {
  vi.stubEnv('DEEPSEEK_API_KEY', undefined);
  const fixtureKey = 'deepseek-fixture-key';
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const upstream = new Request(url, init);
    expect(upstream.headers.get('authorization')).toBe(`Bearer ${fixtureKey}`);
    switch (upstream.url) {
      case 'https://api.deepseek.com/v1/models':
        return Response.json({ data: [{ id: 'deepseek-flash' }] });
      case 'https://api.deepseek.com/v1/tools/asr': {
        const form = await upstream.formData();
        expect(form.has('model')).toBe(false);
        expect(await (form.get('file') as File).text()).toBe('RIFF');
        return Response.json({ text: '录音转写' });
      }
      case 'https://api.deepseek.com/v1/tools/tts':
        expect(await upstream.json()).toMatchObject({ text: '助手回复', format: 'wav', voice_id: 'tide' });
        return new Response('RIFF', { headers: { 'Content-Type': 'audio/wav' } });
      default:
        throw new Error('Unexpected upstream URL');
    }
  });
  const connection = await connectDeepseek(request('/model-providers/deepseek/key', 'PUT', { key: fixtureKey }));
  expect(connection.status).toBe(200);
  expect(await connection.text()).not.toContain(fixtureKey);

  restartApp();
  expect(await state()).toMatchObject({ activeId: 'deepseek', registeredInputs: [expect.objectContaining({ id: 'deepseek', maxSeconds: 120 })], synthesisId: 'deepseek', synthesisProviders: [{
    providerId: 'deepseek', voice: 'stella', voices: [{ id: 'stella', name: '海星' }, { id: 'tide', name: '暗潮' }],
  }] });
  expect((await configureSynthesis(request('/speech/synthesis', 'PATCH', { providerId: 'deepseek', voice: 'unknown' }))).status).toBe(400);
  expect((await configureSynthesis(request('/speech/synthesis', 'PATCH', { providerId: 'deepseek', voice: 'tide' }))).status).toBe(200);
  restartApp();
  expect(await state()).toMatchObject({ synthesisProviders: [{ voice: 'tide' }] });
  const catalog = await (await models(request('/models'))).json();
  expect(catalog.models).toContainEqual(expect.objectContaining({ id: 'deepseek/deepseek-flash' }));
  const form = new FormData();
  form.set('connectionId', 'deepseek');
  form.set('audio', new Blob(['RIFF'], { type: 'audio/wav' }), 'recording.wav');
  expect(await (await transcribe(new Request('http://localhost/api/speech/transcriptions', { method: 'POST', body: form }))).json())
    .toEqual({ text: '录音转写' });
  const tooLong = await synthesize(request('/speech/synthesis', 'POST', { text: '声'.repeat(5001) }));
  expect(tooLong.status).toBe(413);
  expect(await tooLong.json()).toMatchObject({ error: { code: 'speech_text_limit' } });
  const spoken = await synthesize(request('/speech/synthesis', 'POST', { text: '助手回复' }));
  expect(spoken.status).toBe(200);
  expect(spoken.headers.get('content-type')).toBe('audio/wav');
  expect(await spoken.text()).toBe('RIFF');
  expect((await realtime(request('/speech/realtime', 'POST', { connectionId: 'deepseek' }))).status).toBe(409);

  expect((await disconnectProvider(request('/model-providers/deepseek', 'DELETE'), { params: Promise.resolve({ providerId: 'deepseek' }) })).status).toBe(200);
  expect(await state()).toMatchObject({ activeId: null, registeredInputs: [], synthesisId: null, synthesisProviders: [] });
  expect((await synthesize(request('/speech/synthesis', 'POST', { text: '助手回复' }))).status).toBe(409);
});

test('the annotated speech configuration loads through the API without exposing its key', async () => {
  const sample = await readFile(path.resolve('src/app/settings/skills/workbench-guide/references/speech.example.jsonc'), 'utf8');
  const file = path.join(app.dataDir, 'speech.json');
  await writeFile(file, '\uFEFF' + sample);
  const response = await settings(request('/speech'));
  expect(response.status).toBe(200);
  const loaded = await response.json();
  expect(loaded).toMatchObject({ activeId: null, connections: [expect.objectContaining({
    protocol: 'file', baseUrl: 'https://api.example.com/v1', hasKey: true,
  })] });
  expect(JSON.stringify(loaded)).not.toContain('replace-with-your-key');
  await writeFile(file, '// Incomplete edit\n{"connections":');
  expect((await settings(request('/speech'))).status).toBe(500);
  expect(await readFile(file, 'utf8')).toBe('// Incomplete edit\n{"connections":');
});

test('synthesis times out independently of file transcription', async () => {
  await writeFile(app.configFile, JSON.stringify({
    dataDir: app.dataDir, timeouts: { speechTranscriptionMs: 5_000, speechSynthesisMs: 20 },
  }));
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const upstream = new Request(url, init);
    if (upstream.url === 'https://api.deepseek.com/v1/models') return Response.json({ data: [] });
    try {
      await delay(100, undefined, { signal: upstream.signal });
    } catch {
      upstream.signal.throwIfAborted();
    }
    if (upstream.url === 'https://api.deepseek.com/v1/tools/asr') return Response.json({ text: '录音转写' });
    if (upstream.url === 'https://api.deepseek.com/v1/tools/tts') return new Response('RIFF', { headers: { 'Content-Type': 'audio/wav' } });
    throw new Error('Unexpected speech upstream URL');
  });
  const connected = await connectDeepseek(request('/model-providers/deepseek/key', 'PUT', { key: 'test-key' }));
  expect(connected.status).toBe(200);
  const form = new FormData();
  form.set('connectionId', 'deepseek');
  form.set('audio', new Blob(['RIFF'], { type: 'audio/wav' }), 'recording.wav');
  const transcript = await transcribe(new Request('http://localhost/api/speech/transcriptions', { method: 'POST', body: form }));
  expect(await transcript.json()).toEqual({ text: '录音转写' });

  const spoken = await synthesize(request('/speech/synthesis', 'POST', { text: '助手回复' }));
  expect(spoken.status).toBe(504);
  expect(await spoken.json()).toMatchObject({ error: { code: 'speech_timeout' } });
});

test.each([false, true])('adding DeepSeek with activateSpeech=%s respects the chosen speech input', async activateSpeech => {
  const selected = await connection();
  vi.stubGlobal('fetch', async () => Response.json({ data: [{ id: 'deepseek-flash' }] }));
  const connected = await connectDeepseek(request('/model-providers/deepseek/key', 'PUT', { key: 'test-key', activateSpeech }));
  expect(connected.status).toBe(200);
  expect((await state()).activeId).toBe(activateSpeech ? 'deepseek' : selected);
});

test('configured audio limits and upstream timeout apply to speech requests', async () => {
  await writeFile(app.configFile, JSON.stringify({ dataDir: app.dataDir, files: { audioBytes: 4 }, timeouts: { speechTranscriptionMs: 25 } }));
  restartApp();
  const id = await connection();
  vi.stubGlobal('fetch', async (_input: unknown, init: RequestInit) => new Promise<Response>((_resolve, reject) => {
    init.signal!.addEventListener('abort', () => reject(init.signal!.reason), { once: true });
  }));
  expect((await transcribe(audio(id))).status).toBe(413);
  const form = new FormData();
  form.set('connectionId', id);
  form.set('audio', new Blob(['ok']), 'recording.wav');
  const response = await transcribe(new Request('http://localhost/api/speech/transcriptions', { method: 'POST', body: form }));
  expect(response.status).toBe(504);
  expect(await response.json()).toMatchObject({ error: { code: 'speech_timeout' } });
});

test('connections, selection and ChatGPT model persist; keys are retained, replaced or cleared without disclosure', async () => {
  expect(await state()).toMatchObject({ activeId: null, connections: [] });
  const id = await connection();
  expect((await state()).connections).toContainEqual(expect.objectContaining({ id, hasKey: true, baseUrl: 'http://127.0.0.1:8000/v1' }));
  await update(id, { ...input, name: '改名', key: '' });
  restartApp();
  expect((await state()).connections).toContainEqual(expect.objectContaining({ id, name: '改名', hasKey: true }));
  for (const key of ['sk-replaced', '']) {
    const result = await (await update(id, { ...input, key, clearKey: !key })).json();
    expect(result.connections[0].hasKey).toBe(Boolean(key));
    expect(JSON.stringify(result)).not.toContain('sk-');
  }
  await chatgptModel(request('/speech/chatgpt', 'PATCH', { model: 'configured-transcriber' }));
  await select(request('/speech', 'PATCH', { activeId: id }));
  expect(await state()).toMatchObject({ activeId: id, chatgpt: { model: 'configured-transcriber' } });
  await select(request('/speech', 'PATCH', { activeId: null }));
  expect((await state()).activeId).toBeNull();
  await select(request('/speech', 'PATCH', { activeId: id }));
  await remove(id);
  expect(await state()).toMatchObject({ activeId: null, connections: [] });
  expect((await select(request('/speech', 'PATCH', { activeId: id }))).status).toBe(404);
  expect((await remove(randomUUID())).status).toBe(404);
  expect((await update(id, input)).status).toBe(404);
  expect((await testConnection(request('/speech/test', 'POST', { connectionId: id }))).status).toBe(404);
});

test('editing or removing another speech connection preserves the selected connection', async () => {
  const other = await connection({ name: '备用转写' });
  const active = await connection({ name: '当前转写' });
  const selected = (await state()).connections.find((item: { id: string }) => item.id === active);
  const updated = await update(other, { ...input, name: '备用新名称' });
  expect(updated.status).toBe(200);
  expect(await updated.json()).toMatchObject({ activeId: active, connections: expect.arrayContaining([
    selected, expect.objectContaining({ id: other, name: '备用新名称' }),
  ]) });
  expect((await remove(other)).status).toBe(200);
  restartApp();
  expect(await state()).toMatchObject({ activeId: active, connections: [selected] });
});

test('moving a saved speech connection to another origin drops the old credential', async () => {
  const id = await connection();
  const response = await update(id, {
    ...input, baseUrl: 'https://speech.example/v1', key: '',
  });
  expect(response.status).toBe(200);
  restartApp();
  expect((await state()).connections).toContainEqual(expect.objectContaining({
    id, baseUrl: 'https://speech.example/v1', hasKey: false,
  }));
  const outbound = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
    .mockImplementation(async () => Response.json({ text: '转写结果' }));
  vi.stubGlobal('fetch', outbound);
  expect(await (await transcribe(audio(id))).json()).toEqual({ text: '转写结果' });
  expect(outbound).toHaveBeenCalledTimes(1);
  const [url, init] = outbound.mock.calls[0];
  expect(url).toBe('https://speech.example/v1/audio/transcriptions');
  expect(new Headers(init.headers).has('Authorization')).toBe(false);
});

test('invalid addresses and malformed local configuration are rejected without overwriting the file', async () => {
  for (const baseUrl of ['file:///etc/passwd', 'https://user:pass@example.com/v1', 'https://example.com/v1?token=1'])
    expect((await create(request('/speech/connections', 'POST', { ...input, baseUrl }))).status).toBe(400);
  const config = path.join(app.dataDir, 'speech.json');
  await writeFile(config, '{not json');
  expect((await settings(request('/speech'))).status).toBe(500);
  expect((await create(request('/speech/connections', 'POST', input))).status).toBe(500);
  expect(await readFile(config, 'utf8')).toBe('{not json');
  await writeFile(config, '{}');
  expect((await settings(request('/speech'))).status).toBe(500);
});

test('file transcription uploads the selected model and audio using the stored credential', async () => {
  const id = await connection();
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const upstream = new Request(url, init);
    expect(upstream.url).toBe('http://127.0.0.1:8000/v1/audio/transcriptions');
    expect(upstream.headers.get('authorization')).toBe('Bearer sk-private');
    const form = await upstream.formData();
    expect(form.get('model')).toBe('whisper-1');
    expect(await (form.get('file') as File).text()).toBe('audio');
    return Response.json({ text: '可编辑的文字' });
  });
  expect(await (await transcribe(audio(id))).json()).toEqual({ text: '可编辑的文字' });
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const form = init.body as FormData;
    const sample = Buffer.from(await (form.get('file') as File).arrayBuffer());
    expect(sample.subarray(0, 4).toString()).toBe('RIFF');
    return Response.json({ text: '' });
  });
  expect(await (await testConnection(request('/speech/test', 'POST', { connectionId: id }))).json()).toMatchObject({ ok: true });
  expect((await realtime(request('/speech/realtime', 'POST', { connectionId: id, sdp: 'offer' }))).status).toBe(409);
  expect((await transcribe(audio('chatgpt'))).status).toBe(409);
});

test('realtime issues a short-lived audio session for the configured service without exposing its stored key', async () => {
  const timeoutMs = 12_500;
  await writeFile(app.configFile, JSON.stringify({ dataDir: app.dataDir, timeouts: { speechRealtimeMs: timeoutMs } }));
  const id = await connection({ protocol: 'realtime', key: '' });
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const upstream = new Request(url, init);
    expect(upstream.headers.has('authorization')).toBe(false);
    expect(upstream.url).toBe('http://127.0.0.1:8000/v1/realtime/client_secrets');
    expect(await upstream.json()).toMatchObject({ session: { type: 'transcription', audio: { input: { transcription: { model: 'whisper-1' } } } } });
    return Response.json({ value: 'ephemeral-key' });
  });
  const response = await realtime(request('/speech/realtime', 'POST', { connectionId: id }));
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toMatchObject({
    url: 'ws://127.0.0.1:8000/v1/realtime?intent=transcription', key: 'ephemeral-key',
    session: { type: 'transcription', audio: { input: { format: { type: 'audio/pcm', rate: 24000 }, turn_detection: null } } },
    timeoutMs,
  });
  expect(await (await testConnection(request('/speech/test', 'POST', { connectionId: id }))).json()).toMatchObject({ ok: true });
  expect((await transcribe(audio(id))).status).toBe(409);
});

test('upstream authentication, malformed responses and network failure return recoverable errors without secrets', async () => {
  const id = await connection();
  for (const upstream of [
    new Response('sk-private', { status: 401 }),
    new Response('not json', { headers: { 'Content-Type': 'application/json' } }),
  ]) {
    vi.stubGlobal('fetch', async () => upstream);
    const response = await transcribe(audio(id));
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain('sk-private');
  }
  vi.stubGlobal('fetch', async () => { throw new TypeError('connection refused'); });
  const response = await transcribe(audio(id));
  expect(response.status).toBe(502);
  expect(await response.json()).toMatchObject({ error: { code: 'speech_unreachable' } });
});

test('transcription rejects a response that does not contain text', async () => {
  const id = await connection();
  vi.stubGlobal('fetch', async () => Response.json({ text: 42 }));
  expect(await (await transcribe(audio(id))).json()).toMatchObject({ error: { code: 'speech_response_invalid' } });
});

test('cancelling a recording request aborts the in-flight upstream transcription', async () => {
  const id = await connection();
  const upstream = Promise.withResolvers<AbortSignal>();
  vi.stubGlobal('fetch', async (_url: string, { signal }: RequestInit) => new Promise<Response>((_resolve, reject) => {
    signal!.addEventListener('abort', () => reject(signal!.reason), { once: true });
    upstream.resolve(signal!);
  }));
  const controller = new AbortController();
  const response = transcribe(new Request(audio(id), { signal: controller.signal }));
  const signal = await upstream.promise;
  controller.abort();
  expect(signal.aborted).toBe(true);
  const result = await response;
  expect(result.status).toBe(408);
  expect(await result.json()).toMatchObject({ error: { code: 'request_cancelled' } });
});

test('recording requests reject missing or oversized audio before contacting a speech service', async () => {
  const id = await connection();
  const upstream = vi.fn();
  vi.stubGlobal('fetch', upstream);
  const form = new FormData();
  form.set('connectionId', id);
  const missing = await transcribe(new Request('http://localhost/api/speech/transcriptions', { method: 'POST', body: form }));
  expect(missing.status).toBe(400);
  expect((await transcribe(new Request('http://localhost/api/speech/transcriptions', { method: 'POST', body: 'invalid' }))).status).toBe(400);
  const oversized = await transcribe(new Request('http://localhost/api/speech/transcriptions', {
    method: 'POST', headers: { 'Content-Length': '40000001' }, body: 'audio',
  }));
  expect(oversized.status).toBe(413);
  expect(upstream).not.toHaveBeenCalled();
  expect((await realtime(request('/speech/realtime', 'POST', { connectionId: 'chatgpt', sdp: 'offer' }))).status).toBe(409);
});

test.each([
  [404, 'speech_endpoint_missing'], [429, 'speech_limited'], [503, 'speech_unavailable'], [400, 'speech_request_failed'],
])('speech service status %i is reported as %s', async (status, code) => {
  const id = await connection();
  vi.stubGlobal('fetch', async () => new Response(null, { status }));
  const response = await transcribe(audio(id));
  expect(response.status).toBe(502);
  expect(await response.json()).toMatchObject({ error: { code } });
});

test('realtime connection setup reports unsupported services and invalid credentials', async () => {
  const id = await connection({ protocol: 'realtime' });
  let status = 404;
  vi.stubGlobal('fetch', async () => new Response(null, { status }));
  expect(await (await testConnection(request('/speech/test', 'POST', { connectionId: id }))).json()).toMatchObject({ error: { code: 'speech_endpoint_missing' } });
  status = 401;
  const rejected = await testConnection(request('/speech/test', 'POST', { connectionId: id }));
  expect(rejected.status).toBe(502);
  expect(await rejected.json()).toMatchObject({ error: { code: 'speech_auth_failed' } });
});

test('realtime setup uses HTTPS and keeps long-lived API credentials on the server', async () => {
  const id = await connection({ protocol: 'realtime', baseUrl: 'https://speech.example/v1' });
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer sk-private');
    return Response.json({ value: 'ephemeral-key' });
  });
  const session = await (await realtime(request('/speech/realtime', 'POST', { connectionId: id }))).json();
  expect(session).toMatchObject({ url: 'wss://speech.example/v1/realtime?intent=transcription', key: 'ephemeral-key' });
  expect(JSON.stringify(session)).not.toContain('sk-private');
  vi.stubGlobal('fetch', async () => Response.json({ value: '' }));
  expect(await (await realtime(request('/speech/realtime', 'POST', { connectionId: id }))).json()).toMatchObject({ error: { code: 'speech_response_invalid' } });
});

test('connected ChatGPT authorization issues temporary realtime speech credentials without returning the account token', async () => {
  const { callback } = await login();
  await openCallback(callback);
  await expect.poll(async () => (await authorizationState()).authorization?.status).toBe('connected');
  const authorizationFetch = globalThis.fetch;
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/realtime/client_secrets')) {
      expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer private-access');
      return Response.json({ value: 'temporary-speech-key' });
    }
    return authorizationFetch(input, init);
  });
  const answer = await realtime(request('/speech/realtime', 'POST', { connectionId: 'chatgpt' }));
  const session = await answer.json();
  expect(session).toMatchObject({ url: 'wss://api.openai.com/v1/realtime?intent=transcription', key: 'temporary-speech-key' });
  expect(JSON.stringify(session)).not.toContain('private-access');
  const testResult = await testConnection(request('/speech/test', 'POST', { connectionId: 'chatgpt' }));
  expect(await testResult.json()).toMatchObject({ ok: true });
  const form = new FormData();
  form.set('connectionId', 'chatgpt');
  form.set('audio', new Blob(['audio']), 'audio.wav');
  expect((await transcribe(new Request('http://localhost/api/speech/transcriptions', { method: 'POST', body: form }))).status).toBe(409);
});
