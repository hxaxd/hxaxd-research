import { afterAll, beforeAll, expect } from 'vitest';
import { startWorkbenchServer } from '../../support/workbench-server.mjs';

export const limits = { textBytes: 60, previewBytes: 30, uploadFileBytes: 32, uploadTotalBytes: 48, uploadFiles: 3 };
let server: Awaited<ReturnType<typeof startWorkbenchServer>>;
beforeAll(async () => { server = await startWorkbenchServer({ files: limits }); }, 35_000);
afterAll(async () => { await server?.close(); });

export async function createWorkspace() {
  const workspace = await server.createWorkspace();
  function api(resource: string, init?: RequestInit) {
    return server.api(workspace.resource + resource, init);
  }
  return { server, workspace, api };
}

export async function expectFileError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  expect(await response.json()).toMatchObject({ error: { code } });
}
export const materialFile = (path: string) => '/file?' + new URLSearchParams({ path });
