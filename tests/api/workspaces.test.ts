import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startWorkbenchServer } from '../support/workbench-server.mjs';

let server: Awaited<ReturnType<typeof startWorkbenchServer>>;
beforeAll(async () => { server = await startWorkbenchServer(); }, 35_000);
afterAll(async () => { await server?.close(); });

test('creating and renaming a workspace saves only its identity and name', async () => {
  const workspace = await server.createWorkspace();
  const metadata = path.join(workspace.directory, 'workspace.json');
  const identity = { id: workspace.id, name: workspace.name };
  expect(JSON.parse(await readFile(metadata, 'utf8'))).toEqual(identity);

  const renamed = { ...identity, name: '新名称' };
  const response = await server.api(workspace.resource, { method: 'PATCH', body: JSON.stringify({ name: renamed.name }) });
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject(renamed);
  expect(JSON.parse(await readFile(metadata, 'utf8'))).toEqual(renamed);
  expect(await (await server.api('/workspaces')).json()).toContainEqual(expect.objectContaining(renamed));
});

test('external workspace edits are visible immediately and survive a server restart', async () => {
  const workspace = await server.createWorkspace();
  const edited = { id: workspace.id, name: '外部编辑' };
  await writeFile(path.join(workspace.directory, 'workspace.json'), JSON.stringify(edited));
  expect(await (await server.api(workspace.resource)).json()).toMatchObject(edited);
  await server.restart();
  expect(await (await server.api('/workspaces')).json()).toContainEqual(expect.objectContaining(edited));
});

test('one unreadable workspace leaves the others available', async () => {
  const broken = await server.createWorkspace();
  const healthy = await server.createWorkspace('另一工作区');
  await writeFile(path.join(broken.directory, 'workspace.json'), '{invalid');
  const listed = await (await server.api('/workspaces')).json();
  expect(listed).toContainEqual(expect.objectContaining({ id: healthy.id, name: healthy.name }));
  expect(listed).not.toContainEqual(expect.objectContaining({ id: broken.id }));
  expect((await server.api(broken.resource)).status).toBe(422);
  expect((await server.api('/workspaces/' + randomUUID())).status).toBe(404);
});

test('rejected creation and rename requests preserve the existing workspace', async () => {
  const workspace = await server.createWorkspace();
  const create = (id: string) => server.api('/workspaces', { method: 'POST', body: JSON.stringify({ id, name: '替换' }) });
  expect((await create(workspace.id)).status).toBe(409);
  expect((await create('invalid-id')).status).toBe(400);
  const invalid = await server.api(workspace.resource, { method: 'PATCH', body: '{invalid' });
  expect(invalid.status).toBe(400);
  expect(await invalid.json()).toMatchObject({ error: { code: 'invalid_input' } });
  expect(await (await server.api(workspace.resource)).json()).toMatchObject({ id: workspace.id, name: workspace.name });
});
