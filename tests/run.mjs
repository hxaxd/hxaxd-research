import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readAppConfig } from '../src/app/config.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const nodeOnly = args[0] === '--node';
const release = args[0] === '--release';
if (nodeOnly || release) args.shift();
const coverage = release || args[0] === '--coverage';
if (args[0] === '--coverage') args.shift();
const systemVariables = new Set([
  'PATH', 'PATHEXT', 'SYSTEMROOT', 'SYSTEMDRIVE', 'WINDIR', 'COMSPEC',
  'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'TMP', 'TEMP', 'TMPDIR', 'LANG', 'LC_ALL',
]);
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => systemVariables.has(key.toUpperCase())));
env.NEXT_TELEMETRY_DISABLED = '1';
env.PYTHONDONTWRITEBYTECODE = '1';
if (release) env.WORKBENCH_TEST_BUILD = root;
if (coverage) {
  const dir = mkdtempSync(path.join(tmpdir(), 'workbench-api-'));
  env.WORKBENCH_TEST_REQUESTS = path.join(dir, 'requests');
  env.WORKBENCH_TEST_PATHS = path.join(dir, 'paths.json');
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
}

function run(executable, args) {
  const result = spawnSync(executable, args, { cwd: root, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function checkApiCoverage() {
  const paths = JSON.parse(readFileSync(env.WORKBENCH_TEST_PATHS, 'utf8'));
  const requests = readFileSync(env.WORKBENCH_TEST_REQUESTS, 'utf8').split('\n');
  const endpoints = ['GET /api/openapi', ...Object.entries(paths).flatMap(([url, methods]) =>
    Object.keys(methods).map(method => method.toUpperCase() + ' ' + url))];
  const missing = endpoints.filter(endpoint => {
    const pattern = new RegExp('^' + endpoint.replace('{path}', '.+').replace(/\{\w+\}/g, '[^/]+') + '$');
    return !requests.some(request => pattern.test(request));
  });
  console.log(`HTTP API: ${endpoints.length - missing.length}/${endpoints.length} operations returned 2xx`);
  if (missing.length) throw new Error('No successful request for:\n' + missing.join('\n'));
}

const vitest = fileURLToPath(new URL('vitest.mjs', import.meta.resolve('vitest/package.json')));
let python;
if (!nodeOnly) {
  const { translationDir } = readAppConfig(root);
  python = path.join(translationDir, 'python', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  if (!existsSync(python)) throw new Error('Run npm run translation:setup to install the translation test dependencies.');
}
run(process.execPath, [vitest, 'run', ...args]);
if (coverage) checkApiCoverage();
if (python) run(python, ['-X', 'utf8', '-m', 'unittest', 'discover', '-s', 'tests/commands', '-v']);
if (release) run(process.execPath, ['tests/browser/run.mjs']);
