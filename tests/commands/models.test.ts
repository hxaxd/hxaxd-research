import { execFile } from 'node:child_process';
import { createServer, request as httpRequest } from 'node:http';
import { cp, mkdir, mkdtemp, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { expect, test } from 'vitest';

import { providerWorkbench } from '../support/provider-workbench';
import { listenOnLoopback } from '../support/loopback.mjs';
import { startModelServer } from '../support/model-server';
import { login, state, submit } from '../support/chatgpt-authorization';

const execute = promisify(execFile);
const commandEnv = { ...process.env, APP_CONFIG_FILE: path.resolve('config.default.jsonc') };

async function commandDirectory() {
  await mkdir('.runtime/dev', { recursive: true });
  const dataDir = await mkdtemp(path.resolve('.runtime/dev/model-command-'));
  const piDir = path.join(dataDir, 'pi');
  await mkdir(piDir);
  return { dataDir, piDir, cleanup: () => rm(dataDir, { recursive: true, force: true }) };
}

test.each(['configuration', 'environment'])('native model requests use the %s proxy and bypass loopback hosts', async source => {
  const app = await commandDirectory();
  const server = await startModelServer();
  const upstream = new URL(server.config.providers.test.baseUrl);
  const forwarded: string[] = [];
  const proxy = createServer((request, response) => {
    const target = new URL(request.url!);
    forwarded.push(target.hostname);
    const relay = httpRequest({ hostname: upstream.hostname, port: upstream.port, path: target.pathname,
      method: request.method, headers: request.headers }, result => {
      response.writeHead(result.statusCode!, result.headers);
      result.pipe(response);
    });
    request.pipe(relay);
  });
  const proxyUrl = await listenOnLoopback(proxy);
  try {
    const project = path.join(app.dataDir, 'project');
    const runtime = path.join(project, '.runtime');
    await mkdir(runtime, { recursive: true });
    await cp(path.resolve('src'), path.join(project, 'src'), { recursive: true });
    await writeFile(path.join(runtime, 'config.jsonc'), JSON.stringify({ network: {
      proxy: source === 'configuration' ? proxyUrl : null,
    } }));
    const configured = structuredClone(server.config);
    configured.providers.test.baseUrl = 'http://model.invalid/v1';
    const models = path.join(app.piDir, 'models.json');
    await writeFile(models, JSON.stringify(configured));
    const input = path.join(app.dataDir, 'input.json');
    const output = path.join(app.dataDir, 'output.json');
    await writeFile(input, JSON.stringify({ system: 'Test', prompt: 'Hello' }));
    const envProxy = source === 'environment' ? proxyUrl : 'http://127.0.0.1:1';
    const env: NodeJS.ProcessEnv = { ...process.env, HTTP_PROXY: envProxy, HTTPS_PROXY: envProxy,
      http_proxy: envProxy, https_proxy: envProxy, NO_PROXY: '', no_proxy: '' };
    delete env.APP_CONFIG_FILE;
    const cwd = path.join(app.dataDir, 'working-directory');
    await mkdir(cwd);
    const args = [path.join(project, 'src/app/models/invoke.mjs'), '--pi-dir', app.piDir,
      '--model', 'test/test-model', '--input', input, '--output', output];
    await execute(process.execPath, args, { cwd, env });
    expect(JSON.parse(await readFile(output, 'utf8'))).toMatchObject({ text: '测试回答' });
    expect(forwarded).toContain('model.invalid');
    forwarded.length = 0;
    await writeFile(models, JSON.stringify(server.config));
    await unlink(output);
    await execute(process.execPath, args, { cwd, env });
    expect(JSON.parse(await readFile(output, 'utf8'))).toMatchObject({ text: '测试回答' });
    expect(forwarded).toEqual([]);
  } finally {
    proxy.closeAllConnections();
    await new Promise<void>(resolve => proxy.close(() => resolve()));
    await server.close();
    await app.cleanup();
  }
});

test('ChatGPT account requests use the HTTPS proxy and report upstream failure without exposing credentials', async () => {
  const app = await commandDirectory();
  const destinations: string[] = [];
  const proxy = createServer();
  proxy.on('connect', (request, socket) => {
    destinations.push(request.url!);
    socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
  });
  const proxyUrl = await listenOnLoopback(proxy);
  try {
    await writeFile(path.join(app.piDir, 'auth.json'), JSON.stringify({ openai: {
      type: 'oauth', access: 'private-access', refresh: 'private-refresh', clientId: 'oaiapp_test',
      expires: Date.now() + 3600000, scopes: ['chatgpt.tokens.use.direct'],
    } }));
    const result = await execute(process.execPath, [path.resolve('src/app/models/invoke.mjs'), '--pi-dir', app.piDir, '--list'], {
      env: { ...commandEnv, HTTP_PROXY: 'http://127.0.0.1:1', http_proxy: 'http://127.0.0.1:1',
        HTTPS_PROXY: proxyUrl, https_proxy: proxyUrl, NO_PROXY: '', no_proxy: '' },
    });
    const catalog = JSON.parse(result.stdout);
    expect(destinations).toContain('api.openai.com:443');
    expect(catalog.models).toEqual([]);
    expect(catalog.issues).toContainEqual(expect.objectContaining({ provider: 'openai' }));
    expect(result.stdout + result.stderr).not.toContain('private-');
  } finally {
    await new Promise<void>(resolve => proxy.close(() => resolve()));
    await app.cleanup();
  }
});

test('native model command uses registered providers without exposing credentials and submits all blocks together', async () => {
  const app = await commandDirectory();
  const server = await startModelServer();
  try {
    await writeFile(path.join(app.piDir, 'models.json'), JSON.stringify(server.config));
    const command = [path.resolve('src/app/models/invoke.mjs'), '--pi-dir', app.piDir];
    const env = { ...commandEnv, OPENROUTER_API_KEY: 'host-only', PI_PACKAGE_DIR: 'missing-host-pi',
      PI_CODING_AGENT_DIR: path.join(app.dataDir, 'foreign-pi') };
    const catalog = JSON.parse((await execute(process.execPath, [...command, '--list'], { env })).stdout);
    expect(catalog.models.some((model: { id: string }) => model.id.startsWith('openrouter/'))).toBe(false);
    await expect(execute(process.execPath, [...command, '--list', '--model', 'openrouter/openrouter/auto'], { env }))
      .rejects.toThrow('模型不可用');
    expect(catalog.models.some((model: { id: string }) => model.id === 'test/test-model')).toBe(true);
    expect(JSON.stringify(catalog)).not.toContain('test-only-key');
    const selected = JSON.parse((await execute(process.execPath, [...command, '--list', '--model', 'test/test-model'], { env })).stdout);
    expect(selected.models).toEqual([expect.objectContaining({ id: 'test/test-model', thinkingLevels: ['off'] })]);
    await expect(execute(process.execPath, [...command, '--list', '--model', 'test/missing'], { env })).rejects.toThrow('模型不可用');
    const input = path.join(app.dataDir, 'request.json');
    const output = path.join(app.dataDir, 'response.json');
    const system = 'Translate all blocks into Chinese.';
    const prompt = JSON.stringify({ blocks: Array.from({ length: 100 }, (_, index) => ({
      id: `b${index}`, text: `Paragraph ${index}`, preserve: false,
    })) });
    await writeFile(input, JSON.stringify({ system, prompt }));
    await execute(process.execPath, [...command, '--model', 'test/test-model', '--input', input, '--output', output], { env });
    const response = JSON.parse(await readFile(output, 'utf8'));
    expect(server.userPrompts).toEqual([prompt]);
    expect(server.systemPrompts).toEqual([system]);
    expect(response.text).toBe('测试回答');
    expect(JSON.stringify(response)).not.toContain('test-only-key');
  } finally {
    await server.close();
    await app.cleanup();
  }
});

test('the model command can read credentials saved by web authorization', async () => {
  const app = await providerWorkbench();
  const { id, callback } = await login(app);
  expect((await submit(app, id, callback)).status).toBe(200);
  await expect.poll(async () => (await state(app)).authorization?.status).toBe('connected');
  const upstream = `globalThis.fetch = async input => {
    if (String(input) !== 'https://api.openai.com/v1/models') throw new Error('Unexpected external request');
    return Response.json({ models: [{ slug: 'gpt-6-luna', display_name: '账号可用模型', visibility: 'list' }] });
  };`;
  const args = ['--import', 'data:text/javascript,' + encodeURIComponent(upstream),
    path.resolve('src/app/models/invoke.mjs'), '--pi-dir', app.piDir, '--list'];
  const native = JSON.parse((await execute(process.execPath, args, { env: commandEnv })).stdout);
  expect(native.models).toEqual([expect.objectContaining({ id: 'openai/gpt-6-luna', name: '账号可用模型' })]);
  expect(JSON.stringify(native)).not.toContain('private-');
  await expect(execute(process.execPath, [...args, '--model', 'openai/gpt-4.1'], { env: commandEnv })).rejects.toThrow('模型不可用');
});
