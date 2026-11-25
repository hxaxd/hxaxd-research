import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { vi } from 'vitest';

export function restartApp() {
  delete (globalThis as typeof globalThis & { researchAppRuntime?: unknown }).researchAppRuntime;
}

export async function createTestApp() {
  const root = path.resolve('.runtime/dev');
  await mkdir(root, { recursive: true });
  const dataDir = await mkdtemp(path.join(root, 'test-'));
  const configFile = path.join(dataDir, 'config.jsonc');
  const piDir = path.join(dataDir, 'pi');
  await mkdir(piDir);
  await writeFile(configFile, JSON.stringify({ dataDir, tempDir: path.join(dataDir, 'uploads') }));
  vi.stubEnv('APP_CONFIG_FILE', configFile);
  return {
    dataDir, configFile, piDir,
    async cleanup() {
      restartApp();
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
      await rm(dataDir, { recursive: true, force: true });
    },
  };
}

export function request(url: string, method = 'GET', body?: object, headers?: Record<string, string>) {
  return new Request('http://localhost/api' + url, {
    method,
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
