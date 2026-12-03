import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { emptyWorkspace, json, selectText } from './helpers.mjs';

const menu = page => page.locator('[role=menu][data-state=open]');
const item = (page, name) => menu(page).getByRole('menuitem', { name, exact: true });
const dialog = (page, name) => page.getByRole('dialog', { name, exact: true });
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const rightClick = (target, position) => target.click({ button: 'right', position });

async function expectNative(page, target, shiftKey = false) {
  const defaultPrevented = await target.evaluate((element, shiftKey) => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, shiftKey });
    element.dispatchEvent(event);
    return event.defaultPrevented;
  }, shiftKey);
  assert.equal(defaultPrevented, false);
  assert.equal(await menu(page).count(), 0);
}

async function createConversation(server, workspace, name) {
  const id = crypto.randomUUID();
  const response = await server.api(workspace.resource + '/conversations', json('POST', { id, name }));
  assert.equal(response.status, 201, await response.text());
  return id;
}

export async function checkSwitcherContextMenus(browser, server) {
  let active, fallback;
  const { page, workspace } = await emptyWorkspace(browser, server, 1366, async (_page, workspace) => {
    fallback = await createConversation(server, workspace, '保留对话');
    active = await createConversation(server, workspace, '初始对话');
  });
  try {
    await page.goto(server.origin + workspace.resource + '?conversation=' + active);
    const workspaceName = button(page, '切换工作区');
    const conversationName = button(page, '切换对话');
    const popover = page.locator('.entity-switcher-menu');
    for (const trigger of [workspaceName, conversationName]) {
      await trigger.click();
      await popover.waitFor();
      await trigger.click();
      await popover.waitFor({ state: 'hidden' });
      assert.equal(await page.locator('.entity-switcher-input').count(), 0);
    }

    await conversationName.click();
    await button(popover, '重命名 初始对话').click();
    const conversationInput = page.getByRole('textbox', { name: '对话名称' });
    await popover.waitFor({ state: 'hidden' });
    assert.equal(await conversationInput.evaluate(el => el === document.activeElement), true);
    await conversationInput.fill('点按重命名');
    await conversationInput.press('Enter');
    await conversationName.getByText('点按重命名').waitFor();

    const brand = page.locator('.workspace-name .brand-mark');
    const header = page.locator('.materials-header');
    const oldBrand = await brand.boundingBox();
    const oldHeader = await header.boundingBox();
    await rightClick(workspaceName);
    await item(page, '重命名').click();
    const input = page.getByRole('textbox', { name: '工作区名称' });
    await menu(page).waitFor({ state: 'hidden' });
    const newBrand = await brand.boundingBox();
    const inputBox = await input.boundingBox();
    assert.ok(Math.abs(oldBrand.x - newBrand.x) <= 1 && Math.abs(oldBrand.y - newBrand.y) <= 1);
    assert.deepEqual(await header.boundingBox(), oldHeader);
    assert.ok(newBrand.x + newBrand.width + 4 <= inputBox.x);
    assert.ok(inputBox.y >= oldHeader.y + 4 && inputBox.y + inputBox.height <= oldHeader.y + oldHeader.height - 4);
    assert.deepEqual(await input.evaluate(el => [el === document.activeElement, getComputedStyle(el).outlineStyle]), [true, 'none']);
    await expectNative(page, input);
    await input.fill('右键重命名');
    await input.press('Enter');
    await workspaceName.getByText('右键重命名').waitFor();

    await rightClick(conversationName);
    await item(page, '重命名').waitFor();
    await item(page, '新建对话').waitFor();
    await item(page, '删除对话').click();
    const confirm = dialog(page, '删除对话');
    await confirm.getByText('点按重命名').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('conversation'), active);
    await button(confirm, '取消').click();
    await confirm.waitFor({ state: 'hidden' });
    await rightClick(conversationName);
    await item(page, '删除对话').click();
    const [deleted] = await Promise.all([
      page.waitForResponse(response => response.request().method() === 'DELETE' && new URL(response.url()).pathname.endsWith(`/${active}`)),
      button(confirm, '确认删除').click(),
    ]);
    assert.equal(deleted.status(), 200);
    await conversationName.getByText('保留对话').waitFor();
    await page.waitForURL(url => url.searchParams.get('conversation') === fallback);
  } finally { await page.close(); }

  const touch = await browser.newPage({ locale: 'zh-CN', hasTouch: true, viewport: { width: 393, height: 850 } });
  try {
    await touch.goto(server.origin + workspace.resource);
    await button(touch, '材料').tap();
    await button(touch, '切换工作区').tap();
    await button(touch.locator('.entity-switcher-menu'), '重命名 右键重命名').tap();
    const input = touch.getByRole('textbox', { name: '工作区名称' });
    await input.and(touch.locator(':focus')).waitFor();
    assert.equal(await input.inputValue(), '右键重命名');
  } finally { await touch.close(); }
}

export async function checkMaterialsContextMenus(browser, server) {
  const { page, workspace } = await emptyWorkspace(browser, server, 1366, async (_page, workspace) => {
    await mkdir(path.join(workspace.directory, 'materials'));
  });
  try {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    const tree = page.locator('.file-browser-tree');
    const file = button(tree, 'first.txt');
    const folder = button(tree, 'materials');
    await rightClick(file);
    for (const label of ['打开', '在右侧并排打开', '重命名', '移动到…', '删除']) await item(page, label).waitFor();
    assert.equal(await item(page, '刷新材料列表').count(), 0);
    await item(page, '复制相对路径').click();
    await page.getByText('已复制相对路径', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'first.txt');
    await rightClick(file);
    const downloaded = page.waitForEvent('download');
    await item(page, '下载').click();
    assert.equal((await downloaded).suggestedFilename(), 'first.txt');
    await rightClick(file);
    await item(page, '在右侧并排打开').click();
    await page.locator('.reader-panel').getByRole('tab', { name: 'first.txt', selected: true }).waitFor();
    await expectNative(page, page.locator('.editor-document .text-preview'));

    await rightClick(file);
    await rightClick(folder);
    for (const label of ['在此新建文件', '在此新建文件夹', '标记为论文', '展开']) await item(page, label).waitFor();
    assert.equal(await menu(page).count(), 1);
    assert.equal(await item(page, '下载').count(), 0);
    await item(page, '在此新建文件').click();
    const create = dialog(page, '新建文件');
    await create.getByRole('textbox', { name: '名称' }).fill('inside.txt');
    await button(create, '保存').click();
    await button(tree, 'inside.txt').waitFor();
    assert.equal(await readFile(path.join(workspace.directory, 'materials/inside.txt'), 'utf8'), '');

    await rightClick(tree, { x: 20, y: 300 });
    for (const label of ['新建文件', '新建文件夹', '导入材料', '刷新材料列表', '打开命令面板']) await item(page, label).waitFor();
    assert.equal(await menu(page).count(), 1);
    await item(page, '导入材料').click();
    await dialog(page, '导入材料').waitFor();
    await button(dialog(page, '导入材料'), '取消').click();
    await dialog(page, '导入材料').waitFor({ state: 'hidden' });
    await button(page, '导入材料').click();
    await dialog(page, '导入材料').waitFor();
    await button(dialog(page, '导入材料'), '取消').click();
    await dialog(page, '导入材料').waitFor({ state: 'hidden' });
    const search = page.getByRole('searchbox', { name: '搜索材料' });
    await rightClick(search);
    await expectNative(page, search);
  } finally { await page.close(); }
}

export async function checkEditorTabContextMenus(browser, server) {
  const { page } = await emptyWorkspace(browser, server, 1366, async (_page, workspace) => {
    await writeFile(path.join(workspace.directory, 'third.txt'), 'Third excerpt.');
  });
  try {
    const primary = page.locator('.editor-pane[data-group=primary]');
    const secondary = page.locator('.editor-pane[data-group=secondary]');
    const tab = (name, group = primary) => group.getByRole('tab').and(group.getByTitle(name, { exact: true }));
    const open = name => button(page.locator('.file-browser-tree'), name).click();
    for (const name of ['first.txt', 'second.txt', 'third.txt']) await open(name);
    const dirty = async group => {
      await button(group, '编辑').click();
      await group.getByRole('textbox', { name: '文本内容' }).fill('Unsaved changes');
    };
    const guard = dialog(page, '未保存的更改');
    await dirty(primary);
    await rightClick(tab('second.txt'));
    await item(page, '关闭右侧标签').click();
    await guard.waitFor();
    await button(guard, '取消').click();
    await tab('third.txt').waitFor();
    await rightClick(tab('second.txt'));
    await item(page, '关闭右侧标签').click();
    await button(guard, '放弃更改').click();
    await tab('third.txt').waitFor({ state: 'detached' });
    await primary.getByRole('tab', { name: 'second.txt', selected: true }).waitFor();
    await rightClick(tab('second.txt'));
    assert.equal(await item(page, '关闭右侧标签').isDisabled(), true);
    await item(page, '关闭其他标签').click();
    await tab('first.txt').waitFor({ state: 'detached' });
    await rightClick(tab('second.txt'));
    assert.equal(await item(page, '关闭全部标签').isDisabled(), true);
    await item(page, '在右侧并排打开').click();
    await tab('second.txt', secondary).waitFor();
    await tab('second.txt').click();
    await open('first.txt');
    await dirty(secondary);
    await rightClick(tab('first.txt'));
    await item(page, '关闭全部标签').click();
    await guard.waitFor();
    await button(guard, '取消').click();
    assert.equal(await secondary.getByRole('textbox', { name: '文本内容' }).inputValue(), 'Unsaved changes');
    await rightClick(tab('first.txt'));
    await item(page, '关闭全部标签').click();
    await button(guard, '放弃更改').click();
    await secondary.waitFor({ state: 'detached' });
    await tab('first.txt').waitFor({ state: 'detached' });
    await tab('second.txt').waitFor();
    await open('first.txt');
    await rightClick(tab('first.txt'));
    await item(page, '关闭全部标签').click();
    await primary.getByRole('tablist').waitFor({ state: 'detached' });
  } finally { await page.close(); }
}

export async function checkConversationContextMenus(browser, server) {
  let id;
  const { page, workspace } = await emptyWorkspace(browser, server, 1366, async (_page, workspace) => {
    id = await createConversation(server, workspace, '消息菜单');
  });
  try {
    const history = page.locator('.conversation-messages');
    const empty = { x: 22, y: 285 };
    await rightClick(history, empty);
    await item(page, '新建对话').waitFor();
    assert.equal(await item(page, '压缩上下文').isDisabled(), true);
    await page.keyboard.press('Escape');

    const submitted = await server.api(`${workspace.resource}/conversations/${id}/messages`, json('POST', {
      id: crypto.randomUUID(), model: 'test/test-model', text: 'Explain the excerpt and [source](https://example.com)',
      attachments: ['first.txt'], quotes: [{ path: 'second.txt', text: 'Second excerpt.' }],
    }));
    assert.equal(submitted.status, 202, await submitted.text());
    const assistant = history.locator('.chat-message.assistant .markdown[data-reply-id]');
    await rightClick(assistant);
    await item(page, '复制全文').waitFor();
    await item(page, '引用此回复').click();
    await button(page.locator('.composer'), '待发送引用（1）').waitFor();
    await selectText(assistant.locator('p').first());
    await expectNative(page, assistant.locator('p').first());
    await page.evaluate(() => window.getSelection().removeAllRanges());
    await expectNative(page, assistant, true);
    await expectNative(page, history.getByRole('link', { name: 'source' }));

    const attachment = history.locator('.file-attachment-chip');
    const card = history.locator('.quote-card');
    for (const trigger of [attachment, card]) {
      await rightClick(trigger);
      for (const label of ['打开', '在右侧并排打开', '复制相对路径']) await item(page, label).waitFor();
      assert.equal(await item(page, '复制全文').count(), 0);
      assert.equal(await item(page, '新建对话').count(), 0);
      assert.equal(await menu(page).count(), 1);
      if (trigger === attachment) {
        await page.keyboard.press('Escape');
        await menu(page).waitFor({ state: 'hidden' });
      }
    }
    await item(page, '打开').click();
    await page.locator('.reader-panel').getByRole('tab', { name: 'second.txt', selected: true }).waitFor();
    await rightClick(history, empty);
    await item(page, '新建对话').waitFor();
    assert.equal(await item(page, '压缩上下文').isEnabled(), true);
    const request = page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith('/compact'));
    await item(page, '压缩上下文').click();
    assert.deepEqual((await request).postDataJSON(), { model: 'test/test-model', instructions: '' });
  } finally { await page.close(); }
}
