import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { expect, test } from 'vitest';

import { holdProviderRequest, providerWorkbench, type ProviderWorkbench } from '../support/provider-workbench';
import { json } from '../support/workbench-server.mjs';
import { login, openCallback, state as authorizationState } from '../support/chatgpt-authorization';

const input = { name: '本地转写', protocol: 'file', baseUrl: 'http://transcribe.example/v1/', model: 'whisper-1', key: 'sk-private' };
function update(app: ProviderWorkbench, id: string, body: object) {
  return app.api('/speech/connections/' + id, json('PATCH', body));
}
function remove(app: ProviderWorkbench, id: string) {
  return app.api('/speech/connections/' + id, { method: 'DELETE' });
}
async function state(app: ProviderWorkbench) { return (await app.api('/speech')).json(); }
async function connection(app: ProviderWorkbench, extra: object = {}) {
  const response = await app.api('/speech/connections', json('POST', { ...input, ...extra }));
  expect(response.status).toBe(200);
  return (await response.json()).activeId as string;
}
function transcribe(app: ProviderWorkbench, connectionId: string, contents = 'audio', signal?: AbortSignal) {
  const form = new FormData();
  form.set('connectionId', connectionId);
  form.set('audio', new Blob([contents], { type: 'audio/webm' }), 'recording.webm');
  return app.api('/speech/transcriptions', { method: 'POST', body: form, signal });
}

test('an unconnected ChatGPT account cannot be selected for speech', async () => {
  const app = await providerWorkbench();
  expect(await state(app)).toMatchObject({ activeId: null, connections: [], chatgpt: { connected: false } });
  expect((await app.api('/speech', json('PATCH', { activeId: 'chatgpt' }))).status).toBe(409);
});

test('one DeepSeek credential gives the workbench chat, transcription and synthesis after a restart', async () => {
  const app = await providerWorkbench();
  const fixtureKey = 'deepseek-fixture-key';
  app.upstream.respond = async upstream => {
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
  };
  const connection = await app.api('/model-providers/deepseek/key', json('PUT', { key: fixtureKey }));
  expect(connection.status).toBe(200);
  expect(await connection.text()).not.toContain(fixtureKey);

  await app.restart();
  expect(await state(app)).toMatchObject({ activeId: 'deepseek', registeredInputs: [expect.objectContaining({ id: 'deepseek', maxSeconds: 120 })], synthesisId: 'deepseek', synthesisProviders: [{
    providerId: 'deepseek', voice: 'stella', voices: [{ id: 'stella', name: '海星' }, { id: 'tide', name: '暗潮' }],
  }] });
  expect((await app.api('/speech/synthesis', json('PATCH', { providerId: 'deepseek', voice: 'unknown' }))).status).toBe(400);
  expect((await app.api('/speech/synthesis', json('PATCH', { providerId: 'deepseek', voice: 'tide' }))).status).toBe(200);
  await app.restart();
  expect(await state(app)).toMatchObject({ synthesisProviders: [{ voice: 'tide' }] });
  const catalog = await (await app.api('/models')).json();
  expect(catalog.models).toContainEqual(expect.objectContaining({ id: 'deepseek/deepseek-flash' }));
  const form = new FormData();
  form.set('connectionId', 'deepseek');
  form.set('audio', new Blob(['RIFF'], { type: 'audio/wav' }), 'recording.wav');
  expect(await (await app.api('/speech/transcriptions', { method: 'POST', body: form })).json())
    .toEqual({ text: '录音转写' });
  const tooLong = await app.api('/speech/synthesis', json('POST', { text: '声'.repeat(5001) }));
  expect(tooLong.status).toBe(413);
  expect(await tooLong.json()).toMatchObject({ error: { code: 'speech_text_limit' } });
  const spoken = await app.api('/speech/synthesis', json('POST', { text: '助手回复' }));
  expect(spoken.status).toBe(200);
  expect(spoken.headers.get('content-type')).toBe('audio/wav');
  expect(await spoken.text()).toBe('RIFF');
  expect((await app.api('/speech/realtime', json('POST', { connectionId: 'deepseek' }))).status).toBe(409);

  expect((await app.api('/model-providers/deepseek', { method: 'DELETE' })).status).toBe(200);
  expect(await state(app)).toMatchObject({ activeId: null, registeredInputs: [], synthesisId: null, synthesisProviders: [] });
  expect((await app.api('/speech/synthesis', json('POST', { text: '助手回复' }))).status).toBe(409);
});

test('the annotated speech configuration loads through the API without exposing its key', async () => {
  const app = await providerWorkbench();
  const sample = await readFile(path.resolve('src/app/settings/skills/workbench-guide/references/speech.example.jsonc'), 'utf8');
  const file = path.join(app.dataDir, 'speech.json');
  await writeFile(file, '\uFEFF' + sample);
  const response = await app.api('/speech');
  expect(response.status).toBe(200);
  const loaded = await response.json();
  expect(loaded).toMatchObject({ activeId: null, connections: [expect.objectContaining({
    protocol: 'file', baseUrl: 'https://api.example.com/v1', hasKey: true,
  })] });
  expect(JSON.stringify(loaded)).not.toContain('replace-with-your-key');
  await writeFile(file, '// Incomplete edit\n{"connections":');
  expect((await app.api('/speech')).status).toBe(500);
  expect(await readFile(file, 'utf8')).toBe('// Incomplete edit\n{"connections":');
});

test('synthesis times out independently of file transcription', async () => {
  const app = await providerWorkbench({ timeouts: { speechTranscriptionMs: 5_000, speechSynthesisMs: 20 } });
  app.upstream.respond = async upstream => {
    if (upstream.url === 'https://api.deepseek.com/v1/models') return Response.json({ data: [] });
    await delay(100);
    if (upstream.url === 'https://api.deepseek.com/v1/tools/asr') return Response.json({ text: '录音转写' });
    if (upstream.url === 'https://api.deepseek.com/v1/tools/tts') return new Response('RIFF', { headers: { 'Content-Type': 'audio/wav' } });
    throw new Error('Unexpected speech upstream URL');
  };
  const connected = await app.api('/model-providers/deepseek/key', json('PUT', { key: 'test-key' }));
  expect(connected.status).toBe(200);
  const form = new FormData();
  form.set('connectionId', 'deepseek');
  form.set('audio', new Blob(['RIFF'], { type: 'audio/wav' }), 'recording.wav');
  const transcript = await app.api('/speech/transcriptions', { method: 'POST', body: form });
  expect(await transcript.json()).toEqual({ text: '录音转写' });

  const spoken = await app.api('/speech/synthesis', json('POST', { text: '助手回复' }));
  expect(spoken.status).toBe(504);
  expect(await spoken.json()).toMatchObject({ error: { code: 'speech_timeout' } });
});

test.each([false, true])('adding DeepSeek with activateSpeech=%s respects the chosen speech input', async activateSpeech => {
  const app = await providerWorkbench();
  const selected = await connection(app);
  app.upstream.respond = () => Response.json({ data: [{ id: 'deepseek-flash' }] });
  const connected = await app.api('/model-providers/deepseek/key', json('PUT', { key: 'test-key', activateSpeech }));
  expect(connected.status).toBe(200);
  expect((await state(app)).activeId).toBe(activateSpeech ? 'deepseek' : selected);
});

test('configured audio limits and upstream timeout apply to speech requests', async () => {
  const app = await providerWorkbench({ files: { audioBytes: 4 }, timeouts: { speechTranscriptionMs: 120 } });
  const id = await connection(app);
  holdProviderRequest(app);
  expect((await transcribe(app, id, '12345')).status).toBe(413);
  expect(app.requests).toHaveLength(0);
  const response = await transcribe(app, id, '1234');
  expect(response.status).toBe(504);
  expect(await response.json()).toMatchObject({ error: { code: 'speech_timeout' } });
});

test('connections, selection and ChatGPT model persist; keys are retained, replaced or cleared without disclosure', async () => {
  const app = await providerWorkbench();
  expect(await state(app)).toMatchObject({ activeId: null, connections: [] });
  const id = await connection(app, { name: '  ' });
  expect((await state(app)).connections).toContainEqual(expect.objectContaining({
    id, name: 'transcribe.example', hasKey: true, baseUrl: 'http://transcribe.example/v1',
  }));
  await update(app, id, { ...input, name: '改名', key: '' });
  await app.restart();
  expect((await state(app)).connections).toContainEqual(expect.objectContaining({ id, name: '改名', hasKey: true }));
  for (const key of ['sk-replaced', '']) {
    const result = await (await update(app, id, { ...input, key, clearKey: !key })).json();
    expect(result.connections[0].hasKey).toBe(Boolean(key));
    expect(JSON.stringify(result)).not.toContain('sk-');
  }
  await app.api('/speech/chatgpt', json('PATCH', { model: 'configured-transcriber' }));
  await app.api('/speech', json('PATCH', { activeId: id }));
  expect(await state(app)).toMatchObject({ activeId: id, chatgpt: { model: 'configured-transcriber' } });
  await app.api('/speech', json('PATCH', { activeId: null }));
  expect((await state(app)).activeId).toBeNull();
  await app.api('/speech', json('PATCH', { activeId: id }));
  await remove(app, id);
  expect(await state(app)).toMatchObject({ activeId: null, connections: [] });
  expect((await app.api('/speech', json('PATCH', { activeId: id }))).status).toBe(404);
  expect((await remove(app, randomUUID())).status).toBe(404);
  expect((await update(app, id, input)).status).toBe(404);
  expect((await app.api('/speech/test', json('POST', { connectionId: id }))).status).toBe(404);
});

test('editing or removing another speech connection preserves the selected connection', async () => {
  const app = await providerWorkbench();
  const other = await connection(app, { name: '备用转写' });
  const active = await connection(app, { name: '当前转写' });
  const selected = (await state(app)).connections.find((item: { id: string }) => item.id === active);
  const updated = await update(app, other, { ...input, name: '备用新名称' });
  expect(updated.status).toBe(200);
  expect(await updated.json()).toMatchObject({ activeId: active, connections: expect.arrayContaining([
    selected, expect.objectContaining({ id: other, name: '备用新名称' }),
  ]) });
  expect((await remove(app, other)).status).toBe(200);
  await app.restart();
  expect(await state(app)).toMatchObject({ activeId: active, connections: [selected] });
});

test('moving a saved speech connection to another origin drops the old credential', async () => {
  const app = await providerWorkbench();
  const id = await connection(app);
  const response = await update(app, id, {
    ...input, baseUrl: 'https://speech.example/v1', key: '',
  });
  expect(response.status).toBe(200);
  await app.restart();
  expect((await state(app)).connections).toContainEqual(expect.objectContaining({
    id, baseUrl: 'https://speech.example/v1', hasKey: false,
  }));
  app.upstream.respond = () => Response.json({ text: '转写结果' });
  expect(await (await transcribe(app, id)).json()).toEqual({ text: '转写结果' });
  expect(app.requests).toHaveLength(1);
  expect(app.requests[0].url).toBe('https://speech.example/v1/audio/transcriptions');
  expect(app.requests[0].headers.has('Authorization')).toBe(false);
});

test('invalid addresses and malformed local configuration are rejected without overwriting the file', async () => {
  const app = await providerWorkbench();
  for (const baseUrl of ['https://', 'file:///etc/passwd', 'https://user:pass@example.com/v1', 'https://example.com/v1?token=1'])
    expect((await app.api('/speech/connections', json('POST', { ...input, baseUrl }))).status).toBe(400);
  const config = path.join(app.dataDir, 'speech.json');
  await writeFile(config, '{not json');
  expect((await app.api('/speech')).status).toBe(500);
  expect((await app.api('/speech/connections', json('POST', input))).status).toBe(500);
  expect(await readFile(config, 'utf8')).toBe('{not json');
  await writeFile(config, '{}');
  expect((await app.api('/speech')).status).toBe(500);
});

test('file transcription uploads the selected model and audio using the stored credential', async () => {
  const app = await providerWorkbench();
  const id = await connection(app, { key: '  sk-private  ', model: ' whisper-1 ' });
  app.upstream.respond = async upstream => {
    expect(upstream.url).toBe('http://transcribe.example/v1/audio/transcriptions');
    expect(upstream.headers.get('authorization')).toBe('Bearer sk-private');
    const form = await upstream.formData();
    expect(form.get('model')).toBe('whisper-1');
    expect(await (form.get('file') as File).text()).toBe('audio');
    return Response.json({ text: '可编辑的文字' });
  };
  expect(await (await transcribe(app, id)).json()).toEqual({ text: '可编辑的文字' });
  app.upstream.respond = async request => {
    const form = await request.formData();
    const sample = Buffer.from(await (form.get('file') as File).arrayBuffer());
    expect(sample.subarray(0, 4).toString()).toBe('RIFF');
    return Response.json({ text: '' });
  };
  expect(await (await app.api('/speech/test', json('POST', { connectionId: id }))).json()).toMatchObject({ ok: true });
  expect((await app.api('/speech/realtime', json('POST', { connectionId: id, sdp: 'offer' }))).status).toBe(409);
  expect((await transcribe(app, 'chatgpt')).status).toBe(409);
});

test('realtime issues a short-lived audio session for the configured service without exposing its stored key', async () => {
  const timeoutMs = 12_500;
  const app = await providerWorkbench({ timeouts: { speechRealtimeMs: timeoutMs } });
  const id = await connection(app, { protocol: 'realtime', key: '' });
  app.upstream.respond = async upstream => {
    expect(upstream.headers.has('authorization')).toBe(false);
    expect(upstream.url).toBe('http://transcribe.example/v1/realtime/client_secrets');
    expect(await upstream.json()).toMatchObject({ session: { type: 'transcription', audio: { input: { transcription: { model: 'whisper-1' } } } } });
    return Response.json({ value: 'ephemeral-key' });
  };
  const response = await app.api('/speech/realtime', json('POST', { connectionId: id }));
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toMatchObject({
    url: 'ws://transcribe.example/v1/realtime?intent=transcription', key: 'ephemeral-key',
    session: { type: 'transcription', audio: { input: { format: { type: 'audio/pcm', rate: 24000 }, turn_detection: null } } },
    timeoutMs,
  });
  expect(await (await app.api('/speech/test', json('POST', { connectionId: id }))).json()).toMatchObject({ ok: true });
  expect((await transcribe(app, id)).status).toBe(409);
});

test('upstream authentication, malformed responses and network failure return recoverable errors without secrets', async () => {
  const app = await providerWorkbench();
  const id = await connection(app);
  for (const upstream of [
    new Response('sk-private', { status: 401 }),
    new Response('not json', { headers: { 'Content-Type': 'application/json' } }),
  ]) {
    app.upstream.respond = () => upstream;
    const response = await transcribe(app, id);
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain('sk-private');
  }
  app.upstream.respond = () => null;
  const response = await transcribe(app, id);
  expect(response.status).toBe(502);
  expect(await response.json()).toMatchObject({ error: { code: 'speech_unreachable' } });
});

test('transcription rejects a response that does not contain text', async () => {
  const app = await providerWorkbench();
  const id = await connection(app);
  app.upstream.respond = () => Response.json({ text: 42 });
  expect(await (await transcribe(app, id)).json()).toMatchObject({ error: { code: 'speech_response_invalid' } });
});

test('cancelling a recording request aborts the in-flight upstream transcription', async () => {
  const app = await providerWorkbench();
  const id = await connection(app);
  const started = holdProviderRequest(app);
  const controller = new AbortController();
  const response = transcribe(app, id, 'audio', controller.signal);
  const signal = await started;
  controller.abort();
  await expect(response).rejects.toMatchObject({ name: 'AbortError' });
  await expect.poll(() => signal.aborted).toBe(true);
});

test('recording requests reject missing, malformed or oversized audio before contacting a speech service', async () => {
  const app = await providerWorkbench({ files: { audioBytes: 4 } });
  const id = await connection(app);
  const form = new FormData();
  form.set('connectionId', id);
  const missing = await app.api('/speech/transcriptions', { method: 'POST', body: form });
  expect(missing.status).toBe(400);
  expect((await app.api('/speech/transcriptions', { method: 'POST', body: 'invalid' })).status).toBe(400);
  expect((await transcribe(app, id)).status).toBe(413);
  expect(app.requests).toHaveLength(0);
  expect((await app.api('/speech/realtime', json('POST', { connectionId: 'chatgpt', sdp: 'offer' }))).status).toBe(409);
});

test.each([
  [404, 'speech_endpoint_missing'], [429, 'speech_limited'], [503, 'speech_unavailable'], [400, 'speech_request_failed'],
])('speech service status %i is reported as %s', async (status, code) => {
  const app = await providerWorkbench();
  const id = await connection(app);
  app.upstream.respond = () => new Response(null, { status });
  const response = await transcribe(app, id);
  expect(response.status).toBe(502);
  expect(await response.json()).toMatchObject({ error: { code } });
});

test('realtime connection setup reports unsupported services and invalid credentials', async () => {
  const app = await providerWorkbench();
  const id = await connection(app, { protocol: 'realtime' });
  let status = 404;
  app.upstream.respond = () => new Response(null, { status });
  expect(await (await app.api('/speech/test', json('POST', { connectionId: id }))).json()).toMatchObject({ error: { code: 'speech_endpoint_missing' } });
  status = 401;
  const rejected = await app.api('/speech/test', json('POST', { connectionId: id }));
  expect(rejected.status).toBe(502);
  expect(await rejected.json()).toMatchObject({ error: { code: 'speech_auth_failed' } });
});

test('realtime setup uses HTTPS and keeps long-lived API credentials on the server', async () => {
  const app = await providerWorkbench();
  const id = await connection(app, { protocol: 'realtime', baseUrl: 'https://speech.example/v1' });
  app.upstream.respond = request => {
    expect(request.headers.get('authorization')).toBe('Bearer sk-private');
    return Response.json({ value: 'ephemeral-key' });
  };
  const session = await (await app.api('/speech/realtime', json('POST', { connectionId: id }))).json();
  expect(session).toMatchObject({ url: 'wss://speech.example/v1/realtime?intent=transcription', key: 'ephemeral-key' });
  expect(JSON.stringify(session)).not.toContain('sk-private');
  app.upstream.respond = () => Response.json({ value: '' });
  expect(await (await app.api('/speech/realtime', json('POST', { connectionId: id }))).json()).toMatchObject({ error: { code: 'speech_response_invalid' } });
});

test('connected ChatGPT authorization issues temporary realtime speech credentials without returning the account token', async () => {
  const app = await providerWorkbench();
  const { callback } = await login(app);
  await openCallback(callback);
  await expect.poll(async () => (await authorizationState(app)).authorization?.status).toBe('connected');
  app.upstream.respond = request => {
    expect(request.url).toBe('https://api.openai.com/v1/realtime/client_secrets');
    expect(request.headers.get('Authorization')).toBe('Bearer private-access');
    return Response.json({ value: 'temporary-speech-key' });
  };
  const answer = await app.api('/speech/realtime', json('POST', { connectionId: 'chatgpt' }));
  const session = await answer.json();
  expect(session).toMatchObject({ url: 'wss://api.openai.com/v1/realtime?intent=transcription', key: 'temporary-speech-key' });
  expect(JSON.stringify(session)).not.toContain('private-access');
  const testResult = await app.api('/speech/test', json('POST', { connectionId: 'chatgpt' }));
  expect(await testResult.json()).toMatchObject({ ok: true });
  const form = new FormData();
  form.set('connectionId', 'chatgpt');
  form.set('audio', new Blob(['audio']), 'audio.wav');
  expect((await app.api('/speech/transcriptions', { method: 'POST', body: form })).status).toBe(409);
});
