import { execFile, fork } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

export async function startWorkbenchServer(settings = {}, { pdfAssets = false, upstream = '', environment = {} } = {}) {
  const root = path.resolve('.runtime/dev');
  await mkdir(root, { recursive: true });
  const project = await mkdtemp(path.join(root, 'workbench-test-'));
  const dataDir = path.join(project, 'data');
  const templateDir = path.join(project, '.runtime/templates');
  const configFile = path.join(project, 'config.jsonc');
  const build = process.env.WORKBENCH_TEST_BUILD;
  const env = { ...process.env, ...environment, APP_CONFIG_FILE: configFile,
    NODE_ENV: build ? 'production' : 'development', NEXT_TELEMETRY_DISABLED: '1' };
  let child, closed, origin;
  let output = '';

  async function stop() {
    if (!child) return;
    child.kill();
    await closed;
    child = undefined;
  }
  async function start() {
    child = fork(new URL('./next-server.mjs', import.meta.url), [build || project, upstream], {
      cwd: project, silent: true, execArgv: [], env,
    });
    closed = once(child, 'close');
    output = '';
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', chunk => { output = (output + chunk).slice(-8000); });
    }
    try {
      [origin] = await Promise.race([
        once(child, 'message', { signal: AbortSignal.timeout(30_000) }),
        closed.then(() => { throw new Error('Server exited before listening'); }),
      ]);
    } catch (error) {
      throw new Error(`Could not start the test workbench.\n${output}`, { cause: error });
    }
  }
  async function close() {
    await stop();
    await rm(project, { recursive: true, force: true, maxRetries: 6 });
  }
  /** @param {string} resource @param {RequestInit} [init] */
  function api(resource, init) {
    return fetch(origin + '/api' + resource, init);
  }
  async function createWorkspace(name = '测试工作区') {
    const id = crypto.randomUUID();
    const response = await api('/workspaces', json('POST', { id, name }));
    if (response.status !== 201) throw new Error(`Workspace creation returned ${response.status}: ${await response.text()}`);
    return { id, name, directory: path.join(dataDir, 'workspaces', id), resource: '/workspaces/' + id };
  }
  try {
    if (!build) {
      const files = ['src', 'public/icons', 'config.default.jsonc', 'package.json', 'next.config.ts', 'postcss.config.mjs', 'tsconfig.json'];
      await Promise.all(files.map(name => cp(path.resolve(name), path.join(project, name), { recursive: true })));
    }
    await writeFile(configFile, JSON.stringify({ ...settings, dataDir, templateDir, tempDir: path.join(project, 'temp') }));
    const run = script => promisify(execFile)(process.execPath, [path.join(build || project, script)], { cwd: project, env });
    await run('src/app/install.mjs');
    if (pdfAssets && !build) await run('src/app/files/copy-pdf-assets.mjs');
    await start();
    return {
      api, createWorkspace, dataDir, templateDir, get origin() { return origin; }, get output() { return output; },
      disconnect() { child.send('disconnect'); },
      async restart() { await stop(); await start(); },
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}

/** @param {string} method @param {object} [body] */
export function json(method, body) {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}
