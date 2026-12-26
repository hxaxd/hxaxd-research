import assert from 'node:assert/strict';
import { mkdir, readFile, utimes, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { utils, write } from '@e965/xlsx';

import { emptyWorkspace, listenOnLoopback, selectText } from './helpers.mjs';

export async function checkTablePreview(browser, server) {
  const book = utils.book_new();
  utils.book_append_sheet(book, utils.aoa_to_sheet([['实验', '误差'], ['甲', { t: 'n', v: 0.025, z: '0.0%' }]]), '汇总');
  utils.book_append_sheet(book, utils.aoa_to_sheet([['试次', '样本'], [1, '第二组']]), '明细');
  const { page, workspace } = await emptyWorkspace(browser, server, 1440, async (_, workspace) => {
    const put = (name, content) => writeFile(path.join(workspace.directory, name), content);
    await put('results.csv', '\uFEFF编号,描述,读数\r\n0007,"甲,乙\n""复测""",1.00e-3\r\n');
    await put('notes.tsv', '编号\t备注\n' + ('8\t' + 'x'.repeat(520) + '\n').repeat(200) + '9\t末条记录\n');
    await put('data.xlsx', write(book, { bookType: 'xlsx', type: 'buffer' }));
    await put('legacy.xls', write(book, { bookType: 'xls', type: 'buffer' }));
  }, { hasTouch: true });
  const primary = page.locator('[data-group=primary]');
  const secondary = page.locator('[data-group=secondary]');
  const open = name => page.getByRole('button', { name, exact: true }).tap();
  const button = name => primary.getByRole('button', { name, exact: true });
  try {
    await open('results.csv');
    const table = primary.getByRole('table');
    await table.getByRole('cell', { name: '0007' }).waitFor();
    assert.deepEqual(await table.getByRole('cell').allTextContents(), ['编号', '描述', '读数', '0007', '甲,乙\n"复测"', '1.00e-3']);
    await selectText(table.getByText('1.00e-3'));
    await button('引用选段').tap();
    await page.getByRole('button', { name: '待发送引用（1）' }).click();
    assert.equal(await page.getByRole('blockquote').textContent(), '1.00e-3');
    await page.keyboard.press('Escape');
    await button('源码').tap();
    await primary.locator('pre').getByText(/0007,"甲,乙/).waitFor();
    await page.reload();
    await button('编辑').tap();
    await primary.getByRole('textbox', { name: '文本内容' }).fill('编号,读数\n0008,0.08');
    await button('保存').tap();
    await primary.getByRole('img', { name: '未保存的更改' }).waitFor({ state: 'detached' });
    await button('退出编辑').tap();
    await button('预览').tap();
    await table.getByRole('cell', { name: '0008' }).waitFor();
    assert.equal(await readFile(path.join(workspace.directory, 'results.csv'), 'utf8'), '编号,读数\n0008,0.08');

    await open('notes.tsv');
    await button('下一页').tap();
    await table.getByRole('cell', { name: '末条记录' }).waitFor();
    await open('legacy.xls');
    await table.getByRole('cell', { name: '2.5%' }).waitFor();
    await open('data.xlsx');
    await primary.getByRole('tab', { name: 'data.xlsx', selected: true }).waitFor();
    await button('并排对照').tap();
    await secondary.getByRole('combobox', { name: '工作表' }).selectOption({ label: '明细' });
    await secondary.getByRole('table', { name: '明细' }).getByRole('cell', { name: '第二组' }).waitFor();
    await primary.getByRole('table', { name: '汇总' }).getByRole('cell', { name: '2.5%' }).waitFor();
  } finally { await page.close(); }
}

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

export async function checkLongDraft(browser, server) {
  const original = '例'.repeat(33_333);
  const { page, workspace } = await emptyWorkspace(browser, server, 1366, async (_, workspace) => {
    await writeFile(path.join(workspace.directory, 'notes.txt'), original);
  });
  try {
    const editor = page.getByRole('textbox', { name: '文本内容' });
    const button = name => page.getByRole('button', { name, exact: true });
    await button('notes.txt').click();
    await button('编辑').click();
    for (const suffix of ['甲', '甲乙']) {
      await editor.fill(original + suffix);
      await button('保存').click();
      await page.getByRole('img', { name: '未保存的更改' }).waitFor({ state: 'detached' });
      assert.equal(await readFile(path.join(workspace.directory, 'notes.txt'), 'utf8'), original + suffix);
    }
    await button('退出编辑').click();
    await page.getByText('文本预览已截断').waitFor();
    await button('编辑').click();
    assert.equal(await editor.inputValue(), original + '甲乙');
    await editor.fill('我的草稿');
    await writeFile(path.join(workspace.directory, 'notes.txt'), original + '丙');
    await button('重新加载').waitFor();
    assert.equal(await editor.inputValue(), '我的草稿');
    await button('重新加载').click();
    await button('重新加载').waitFor({ state: 'hidden' });
    assert.equal(await editor.inputValue(), original + '丙');
  } finally { await page.close(); }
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
    const textRoute = url => url.pathname === new URL(fileRoute).pathname && url.searchParams.get('path') === 'draft.md';
    await page.route(textRoute, async route => { await releaseRead.promise; await route.continue().catch(() => {}); });
    try {
      await editor.fill('# Another local draft');
      const checking = page.waitForRequest(request => textRoute(new URL(request.url())));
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
    await page.getByRole('menuitem', { name: '移动到…' }).click();
    const rename = page.getByRole('dialog', { name: '移动到…' });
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
    await page.getByRole('menuitem', { name: '移动到…' }).click();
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
      await page.route(server.origin + '/api' + workspace.resource + '/events', route =>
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
