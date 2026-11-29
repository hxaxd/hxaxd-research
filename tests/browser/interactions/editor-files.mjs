import assert from 'node:assert/strict';
import { mkdir, readFile, utimes, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

import { emptyWorkspace, listenOnLoopback } from './helpers.mjs';

export async function checkReaderSurvivesDirectoryChanges(browser, server) {
  const { page, workspace } = await emptyWorkspace(browser, server, 1366);
  try {
    const filename = path.join(workspace.directory, 'long.md');
    await writeFile(filename, '# Reading notes\n\n' + 'A paragraph to scroll past.\n\n'.repeat(80));
    await page.getByRole('button', { name: 'long.md', exact: true }).click();
    await page.getByRole('heading', { name: 'Reading notes' }).waitFor();
    const documentView = page.locator('.document-markdown');
    const original = await documentView.elementHandle();
    const before = await original.evaluate(el => { el.scrollTop = 400; return el.scrollTop; });
    assert.ok(before > 0);

    await page.getByRole('button', { name: '材料操作' }).click();
    await page.getByRole('menuitem', { name: '新建文件夹' }).click();
    const dialog = page.getByRole('dialog', { name: '新建文件夹' });
    await dialog.getByRole('textbox', { name: '名称' }).fill('New folder');
    await dialog.getByRole('button', { name: '保存', exact: true }).click();
    await page.getByRole('button', { name: 'New folder', exact: true }).waitFor();
    assert.deepEqual(await original.evaluate(el => ({ mounted: el.isConnected, scrollTop: el.scrollTop })),
      { mounted: true, scrollTop: before });

    for (const folder of ['Left', 'Right']) {
      const directory = path.join(workspace.directory, folder);
      await mkdir(directory);
      await writeFile(path.join(directory, `${folder}.txt`), folder);
      await page.getByRole('button', { name: folder, exact: true }).click();
      await page.getByRole('button', { name: `${folder}.txt`, exact: true }).waitFor();
    }
    const directories = new Set();
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname === '/api' + workspace.resource + '/files') directories.add(url.searchParams.get('path'));
    });
    await writeFile(path.join(workspace.directory, 'Left', 'Changed.txt'), 'Changed');
    await page.getByRole('button', { name: 'Changed.txt', exact: true }).waitFor();
    assert.deepEqual([...directories].sort(), ['', 'Left']);

    await writeFile(filename, '# Updated notes');
    await page.getByRole('heading', { name: 'Updated notes' }).waitFor();
  } finally {
    await page.close();
  }
}

export async function checkTextEditingAndFileManagement(browser, server) {
  const { page, workspace } = await emptyWorkspace(browser, server, 1366);
  const filename = path.join(workspace.directory, 'draft.md');
  const other = path.join(workspace.directory, 'reference.txt');
  const primary = page.locator('.editor-pane[data-group="primary"]');
  const tools = primary.locator('.reader-tools');
  const editor = primary.getByRole('textbox', { name: '文本内容' });
  const diskConflict = primary.getByRole('status').filter({ hasText: '文件已在磁盘上被修改' });
  const fileRoute = `${server.origin}/api${workspace.resource}/file`;
  const beforeUnloadBlocked = () => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  const externalWrite = async (text, age = 0) => {
    await writeFile(filename, text);
    if (age) { const time = Date.now() / 1000 - age; await utimes(filename, time, time); }
  };
  try {
    await writeFile(other, 'Reference text');
    await page.getByRole('button', { name: 'reference.txt', exact: true }).click();
    await page.getByRole('button', { name: '材料操作' }).click();
    await page.getByRole('menuitem', { name: '新建文件', exact: true }).click();
    const create = page.getByRole('dialog', { name: '新建文件', exact: true });
    await create.getByRole('textbox', { name: '名称' }).fill('draft.md');
    await create.getByRole('button', { name: '保存', exact: true }).click();
    await primary.getByRole('tab', { name: 'draft.md', exact: true, selected: true }).waitFor();
    assert.equal(await readFile(filename, 'utf8'), '');
    await tools.getByRole('button', { name: '编辑', exact: true }).click();
    await editor.fill('# First draft');
    await primary.getByRole('img', { name: '未保存的更改' }).waitFor();
    assert.equal(await beforeUnloadBlocked(), true);
    const saved = page.waitForResponse(response => response.url() === fileRoute && response.request().method() === 'PUT');
    await editor.press('Control+s');
    assert.equal((await saved).status(), 200);
    await primary.getByRole('img', { name: '未保存的更改' }).waitFor({ state: 'detached' });
    assert.equal(await beforeUnloadBlocked(), false);
    assert.equal(await readFile(filename, 'utf8'), '# First draft');

    await externalWrite('# Disk update while clean', 30);
    await page.waitForFunction(() => document.querySelector('.text-editor textarea')?.value === '# Disk update while clean');
    assert.equal(await diskConflict.count(), 0);
    await editor.fill('# Unsaved local draft');
    await editor.evaluate(el => el.setSelectionRange(4, 8));
    const sameEditor = await editor.elementHandle();
    await externalWrite('# Disk update while dirty', 60);
    await diskConflict.waitFor();
    assert.deepEqual(await sameEditor.evaluate(el => ({ mounted: el.isConnected, value: el.value, range: [el.selectionStart, el.selectionEnd] })),
      { mounted: true, value: '# Unsaved local draft', range: [4, 8] });
    await primary.getByRole('button', { name: '覆盖保存', exact: true }).click();
    await diskConflict.waitFor({ state: 'detached' });
    assert.equal(await readFile(filename, 'utf8'), '# Unsaved local draft');

    // Hold only the SSE-triggered read so the actual PUT detects the next disk change first.
    const releaseRead = Promise.withResolvers();
    const textRoute = `${fileRoute}?path=draft.md&format=text`;
    await page.route(textRoute, async route => { await releaseRead.promise; await route.continue().catch(() => {}); });
    try {
      await editor.fill('# Another local draft');
      const checking = page.waitForRequest(textRoute);
      await externalWrite('# Latest disk version', 90);
      await checking;
      const conflict = page.waitForResponse(response => response.url() === fileRoute && response.request().method() === 'PUT');
      await editor.press('Control+s');
      const result = await conflict;
      assert.equal(result.status(), 409);
      assert.equal((await result.json()).error.code, 'file_changed');
      await diskConflict.waitFor();
      assert.equal(await editor.inputValue(), '# Another local draft');
    } finally { releaseRead.resolve(); await page.unroute(textRoute); }
    await primary.getByRole('button', { name: '重新加载', exact: true }).click();
    await diskConflict.waitFor({ state: 'detached' });
    assert.equal(await editor.inputValue(), '# Latest disk version');

    await editor.fill('# Final contents');
    const unsaved = page.getByRole('dialog', { name: '未保存的更改' });
    await primary.getByRole('tab', { name: 'reference.txt', exact: true }).click();
    await unsaved.getByRole('button', { name: '取消' }).click();
    assert.equal(await editor.inputValue(), '# Final contents');
    await primary.getByRole('button', { name: '关闭 draft.md', exact: true }).click();
    await unsaved.getByRole('button', { name: '取消' }).click();
    await tools.getByRole('button', { name: '退出编辑', exact: true }).click();
    await unsaved.getByRole('button', { name: '保存', exact: true }).click();
    await primary.getByRole('heading', { name: 'Final contents' }).waitFor();
    assert.equal(await readFile(filename, 'utf8'), '# Final contents');
    await tools.getByRole('button', { name: '编辑', exact: true }).click();
    await editor.fill('# Do not save');
    await primary.getByRole('tab', { name: 'reference.txt', exact: true }).click();
    await unsaved.getByRole('button', { name: '放弃更改' }).click();
    await primary.getByText('Reference text', { exact: true }).waitFor();
    assert.equal(await readFile(filename, 'utf8'), '# Final contents');
    await primary.getByRole('tab', { name: 'draft.md', exact: true }).click();

    const row = name => page.locator('.file-leaf').filter({ has: page.getByRole('button', { name, exact: true }) });
    const menu = async name => {
      await row(name).hover();
      await row(name).getByRole('button', { name: '文件操作', exact: true }).click();
    };
    await menu('draft.md');
    await page.getByRole('menuitem', { name: '重命名 / 移动' }).click();
    const rename = page.getByRole('dialog', { name: '重命名 / 移动' });
    await rename.getByRole('textbox', { name: '相对路径' }).fill('renamed.md');
    await rename.getByRole('button', { name: '保存', exact: true }).click();
    await primary.getByRole('tab', { name: 'renamed.md', exact: true, selected: true }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('file'), 'renamed.md');
    await menu('renamed.md');
    await page.getByRole('menuitem', { name: '删除', exact: true }).click();
    const deletion = page.getByRole('dialog', { name: '确认删除' });
    await deletion.getByText('renamed.md', { exact: true }).waitFor();
    await deletion.getByRole('button', { name: '删除', exact: true }).click();
    await primary.getByRole('tab', { name: 'renamed.md', exact: true }).waitFor({ state: 'detached' });
    await primary.getByRole('tab', { name: 'reference.txt', exact: true, selected: true }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('file'), 'reference.txt');
    await assert.rejects(readFile(path.join(workspace.directory, 'renamed.md')), { code: 'ENOENT' });

    await mkdir(path.join(workspace.directory, 'folder'));
    const folderMenu = async name => {
      const folder = page.locator('.file-tree-row').filter({ has: page.getByRole('button', { name, exact: true }) });
      await folder.hover();
      await folder.getByRole('button', { name: '文件夹操作' }).click();
    };
    const createIn = async (item, title, name) => {
      await folderMenu('folder');
      await page.getByRole('menuitem', { name: item, exact: true }).click();
      const dialog = page.getByRole('dialog', { name: title, exact: true });
      await dialog.getByRole('textbox', { name: '名称' }).fill(name);
      await dialog.getByRole('button', { name: '保存', exact: true }).click();
    };
    await createIn('在此新建文件夹', '新建文件夹', 'child');
    await page.getByRole('button', { name: 'child', exact: true }).waitFor();
    await createIn('在此新建文件', '新建文件', 'nested.txt');
    await primary.getByRole('tab', { name: 'nested.txt', selected: true }).waitFor();
    await row('nested.txt').hover();
    await row('nested.txt').getByRole('button', { name: '在右侧并排打开' }).click();
    const secondary = page.locator('.editor-pane[data-group="secondary"]');
    await secondary.getByRole('tab', { name: 'nested.txt', selected: true }).waitFor();
    await folderMenu('folder');
    await page.getByRole('menuitem', { name: '重命名 / 移动' }).click();
    await rename.getByRole('textbox', { name: '相对路径' }).fill('moved');
    await rename.getByRole('button', { name: '保存', exact: true }).click();
    for (const group of [primary, secondary]) {
      const tab = group.getByRole('tab', { name: 'nested.txt', selected: true });
      await group.locator('[role="tab"][title="moved/nested.txt"]').and(tab).waitFor();
    }
    assert.equal(new URL(page.url()).searchParams.get('file'), 'moved/nested.txt');
    await folderMenu('moved');
    await page.getByRole('menuitem', { name: '删除', exact: true }).click();
    await deletion.getByText('moved', { exact: true }).waitFor();
    await deletion.getByRole('button', { name: '删除', exact: true }).click();
    await secondary.waitFor({ state: 'detached' });
    await primary.getByRole('tab', { name: 'reference.txt', selected: true }).waitFor();
  } finally { await page.close(); }
}

export async function checkExpandedDirectoryEvent(browser, server) {
  const ready = Promise.withResolvers();
  let stream;
  const events = createServer((_request, response) => {
    stream = response;
    ready.resolve();
  });
  const origin = await listenOnLoopback(events);
  let page;
  try {
    const { page: workbench, workspace } = await emptyWorkspace(browser, server, 1366, async (page, workspace) => {
      const directory = path.join(workspace.directory, 'Expanded');
      await mkdir(directory);
      await writeFile(path.join(directory, 'original.txt'), 'Original');
      // Keep a real SSE connection open so an automatic reconnect cannot refresh the whole tree.
      await page.route(server.origin + '/api' + workspace.resource + '/files/events', route =>
        route.fulfill({ status: 307, headers: { location: origin + '/events' } }));
    });
    page = workbench;
    const folder = page.getByRole('button', { name: 'Expanded', exact: true });
    await folder.waitFor();
    const rootList = server.origin + '/api' + workspace.resource + '/files?path=';
    await Promise.all([
      page.waitForResponse(rootList),
      ready.promise.then(() => {
        stream.writeHead(200, { 'Content-Type': 'text/event-stream', 'Access-Control-Allow-Origin': '*' });
        stream.write(': connected\n\n');
      }),
    ]);
    await folder.click();
    await page.getByRole('button', { name: 'original.txt', exact: true }).waitFor();
    await writeFile(path.join(workspace.directory, 'Expanded', 'added.txt'), 'Added');
    stream.write('data: ' + JSON.stringify({ paths: ['Expanded'] }) + '\n\n');
    await page.getByRole('button', { name: 'added.txt', exact: true }).waitFor();
  } finally {
    await page?.close();
    stream?.end();
    events.closeAllConnections();
    await new Promise(resolve => events.close(resolve));
  }
}
