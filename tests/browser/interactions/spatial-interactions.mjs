import assert from 'node:assert/strict';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { emptyWorkspace } from './helpers.mjs';

const pane = (page, group) => page.locator(`.editor-pane[data-group="${group}"]`);
const material = (page, value) => page.locator(`.file-tree-row[data-path="${value}"] > button.file-open`);
const tab = (group, name) => group.getByRole('tab', { name, exact: true });
const selected = (group, name) => group.getByRole('tab', { name, exact: true, selected: true });
const stepInto = name => `浏览 ${name}`;

export async function drag(page, source, target, { x = 0.5, y = 0.5, during } = {}) {
  await source.scrollIntoViewIfNeeded();
  await target.waitFor();
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  try {
    await page.mouse.move(to.x + to.width * x, to.y + to.height * y, { steps: 12 });
    await page.mouse.move(to.x + to.width * x, to.y + to.height * y);
    await during?.();
  } finally { await page.mouse.up(); }
}

export async function checkSpatialEditor(browser, server) {
  const { page } = await emptyWorkspace(browser, server, 1440, async (_page, workspace) => {
    await mkdir(path.join(workspace.directory, 'papers/topic'), { recursive: true });
    for (const name of ['alpha', 'beta', 'gamma']) await writeFile(path.join(workspace.directory, 'papers/topic', `${name}.txt`), name);
    for (let i = 0; i < 5; i++) await writeFile(path.join(workspace.directory, `reading-notes-for-the-workbench-${i}.txt`), 'Wheel scroll');
  });
  const primary = pane(page, 'primary'), secondary = pane(page, 'secondary');
  const panels = (materials, conversation) => page.locator(`.workspace-shell[data-materials-open="${materials}"][data-conversation-open="${conversation}"]`);
  const breadcrumb = primary.locator('.editor-breadcrumb');
  try {
    await material(page, 'first.txt').click();
    await material(page, 'second.txt').click();
    await selected(primary, 'second.txt').waitFor();
    await drag(page, tab(primary, 'first.txt'), tab(primary, 'second.txt'), { x: 0.96,
      during: () => primary.locator('.editor-tab[data-drop-edge="after"]').waitFor() });
    await page.waitForFunction(() => [...document.querySelectorAll('.editor-pane[data-group="primary"] [role="tab"]')]
      .map(tab => tab.title).join(',') === 'second.txt,first.txt');

    await panels(true, true).waitFor();
    await page.keyboard.press('Control+j');
    await panels(true, false).waitFor();
    await tab(primary, 'first.txt').dblclick();
    await panels(false, false).waitFor();
    await tab(primary, 'first.txt').dblclick();
    await panels(true, false).waitFor();
    await page.keyboard.press('Control+j');
    await panels(true, true).waitFor();

    await primary.getByRole('button', { name: '编辑', exact: true }).click();
    const draft = primary.getByRole('textbox', { name: '文本内容' });
    await draft.fill('Unsaved drag');
    const splitDrag = () => drag(page, primary.locator('[role="tab"][title="first.txt"]'), primary.locator('.editor-document'), { x: 0.9,
      during: () => primary.locator('.editor-drop-zone[data-zone="split-right"]').waitFor() });
    await splitDrag();
    const guard = page.getByRole('dialog', { name: '未保存的更改' });
    await guard.getByRole('button', { name: '取消' }).click();
    assert.equal(await draft.inputValue(), 'Unsaved drag');
    assert.equal(await secondary.count(), 0);
    await splitDrag();
    await guard.getByRole('button', { name: '放弃更改' }).click();
    await selected(secondary, 'first.txt').waitFor();
    await tab(primary, 'first.txt').waitFor({ state: 'detached' });
    const targetTab = tab(primary, 'second.txt');
    await targetTab.scrollIntoViewIfNeeded();
    await drag(page, tab(secondary, 'first.txt'), targetTab, { x: 0.25,
      during: () => primary.locator('.editor-tab[data-drop-edge="before"]').waitFor() });
    await secondary.waitFor({ state: 'detached' });
    assert.deepEqual(await primary.getByRole('tab').allTextContents(), ['first.txt', 'second.txt']);

    await material(page, 'papers').click();
    await material(page, 'papers/topic').click();
    await material(page, 'papers/topic/alpha.txt').click();
    await breadcrumb.getByRole('button', { name: stepInto('topic') }).click();
    const alpha = page.getByRole('menuitem', { name: 'alpha.txt' });
    await alpha.locator('[aria-current="page"]').waitFor();
    await page.getByRole('menuitem', { name: 'beta.txt' }).click();
    await selected(primary, 'beta.txt').waitFor();
    await breadcrumb.getByRole('button', { name: stepInto('beta.txt') }).click();
    await page.getByRole('menuitem', { name: 'gamma.txt' }).click();
    await selected(primary, 'gamma.txt').waitFor();
    await material(page, 'papers').click();
    await page.keyboard.press('Control+b');
    await panels(false, true).waitFor();
    await breadcrumb.getByRole('button', { name: '在材料树中定位' }).click();
    await panels(true, true).waitFor();
    const revealed = page.locator('[data-path="papers/topic/gamma.txt"][data-revealed="true"]');
    await revealed.waitFor();
    await revealed.locator('.file-open:focus').waitFor();
    await revealed.waitFor({ state: 'detached' });

    await tab(primary, 'gamma.txt').click({ button: 'right' });
    await page.getByRole('menuitem', { name: '关闭', exact: true }).click();
    await tab(primary, 'beta.txt').click({ button: 'right' });
    await page.getByRole('menuitem', { name: '重新打开关闭的标签' }).click();
    await selected(primary, 'gamma.txt').waitFor();
    await tab(primary, 'gamma.txt').click({ button: 'right' });
    await page.getByRole('menuitem', { name: '关闭全部标签' }).click();
    const launch = primary.locator('.reader-launchpad');
    await launch.getByRole('heading', { name: '最近打开' }).waitFor();
    for (const name of ['浏览材料', '命令面板', '导入材料']) await launch.getByRole('button', { name, exact: true }).waitFor();
    const launchMetrics = await launch.evaluate(el => {
      const buttons = Array.from(el.querySelectorAll('.reader-launch-actions button'), b => b.getBoundingClientRect());
      const pathEl = el.querySelector('.reader-resume small');
      return {
        resumeWidth: el.querySelector('.reader-resume').getBoundingClientRect().width,
        sameRow: buttons.every(b => Math.abs(b.top - buttons[0].top) <= 1),
        pathTruncated: pathEl ? pathEl.scrollWidth > pathEl.clientWidth + 1 : false,
      };
    });
    assert.ok(launchMetrics.resumeWidth >= 460, 'Launchpad recent list is too narrow: ' + JSON.stringify(launchMetrics));
    assert.ok(launchMetrics.sameRow, 'Launchpad action buttons wrapped unnecessarily: ' + JSON.stringify(launchMetrics));
    assert.equal(launchMetrics.pathTruncated, false, 'Launchpad path truncated despite room');
    await launch.getByRole('button', { name: /gamma\.txt/ }).click();
    await selected(primary, 'gamma.txt').waitFor();

    for (let i = 0; i < 5; i++) await material(page, `reading-notes-for-the-workbench-${i}.txt`).click();
    const strip = primary.getByRole('tablist');
    await strip.hover();
    await strip.evaluate(el => { el.scrollLeft = 0; });
    await page.mouse.wheel(0, 120);
    await page.waitForFunction(() => document.querySelector('.editor-tabs').scrollLeft > 0);
  } finally { await page.close(); }
}

export async function checkSpatialTouch(browser, server) {
  const { page } = await emptyWorkspace(browser, server, 1440, undefined, { hasTouch: true });
  const primary = pane(page, 'primary');
  try {
    await material(page, 'first.txt').tap();
    await material(page, 'second.txt').tap();
    const menu = name => tab(primary, name).locator('..').getByRole('button', { name: '标签操作' });
    assert.ok((await menu('first.txt').boundingBox()).height >= 44);
    await menu('first.txt').tap();
    await page.getByRole('menuitem', { name: '向后移动标签' }).tap();
    await page.getByRole('menu').waitFor({ state: 'detached' });
    assert.deepEqual(await primary.getByRole('tab').allTextContents(), ['second.txt', 'first.txt']);
    await menu('first.txt').tap();
    await page.getByRole('menuitem', { name: '移动标签到另一窗格' }).tap();
    await selected(pane(page, 'secondary'), 'first.txt').waitFor();
    const reveal = pane(page, 'secondary').getByRole('button', { name: '在材料树中定位' });
    assert.ok((await reveal.boundingBox()).height >= 44);
    await reveal.tap();
    await page.locator('[data-path="first.txt"][data-revealed="true"]').waitFor();
    await material(page, 'first.txt').locator('..').getByRole('button', { name: '文件操作' }).tap();
    await page.getByRole('menuitem', { name: '添加到对话附件' }).tap();
    await page.locator('.composer-file').getByText('first.txt', { exact: true }).waitFor();
  } finally { await page.close(); }
}

export async function checkSpatialMaterials(browser, server) {
  const { page, workspace } = await emptyWorkspace(browser, server, 1440, async (_page, workspace) => {
    await mkdir(path.join(workspace.directory, 'target/child'), { recursive: true });
    const response = await server.api(workspace.resource + '/conversations', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: crypto.randomUUID(), name: '附件测试' }),
    });
    assert.equal(response.status, 201, await response.text());
  });
  const primary = pane(page, 'primary'), secondary = pane(page, 'secondary');
  const folder = material(page, 'target');
  const row = value => page.locator(`.file-tree-row[data-path="${value}"]`);
  const file = `${server.origin}/api${workspace.resource}/file`;
  const patch = () => page.waitForResponse(response => response.url() === file && response.request().method() === 'PATCH');
  try {
    await folder.focus();
    await page.keyboard.press('ArrowRight');
    const child = material(page, 'target/child');
    await child.waitFor();
    await page.keyboard.press('ArrowRight');
    assert.equal(await child.evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('ArrowLeft');
    assert.equal(await folder.evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('ArrowLeft');
    await child.waitFor({ state: 'detached' });
    await page.keyboard.press('ArrowDown');
    const first = material(page, 'first.txt');
    const second = material(page, 'second.txt');
    assert.equal(await first.evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('ArrowDown');
    assert.equal(await second.evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Delete');
    const deletion = page.getByRole('dialog', { name: '确认删除' });
    await deletion.getByText('first.txt', { exact: true }).waitFor();
    await deletion.getByRole('button', { name: '取消' }).click();

    await first.click();
    await selected(primary, 'first.txt').waitFor();
    const moved = patch();
    await drag(page, first, folder, { during: async () => {
      await row('target').and(page.locator('[data-drop-target="true"]')).waitFor();
      await child.waitFor();
    } });
    assert.deepEqual(await (await moved).json(), { path: 'first.txt', to: 'target/first.txt' });
    await primary.locator('[role="tab"][title="target/first.txt"]').waitFor();
    assert.equal(await readFile(path.join(workspace.directory, 'target/first.txt'), 'utf8'), 'First excerpt.');
    await assert.rejects(stat(path.join(workspace.directory, 'first.txt')), { code: 'ENOENT' });
    const nested = material(page, 'target/first.txt');
    await nested.press('F2');
    const inline = page.getByRole('textbox', { name: '重命名', exact: true });
    assert.deepEqual(await inline.evaluate(el => [el.value, el.selectionStart, el.selectionEnd]), ['first.txt', 0, 5]);
    await inline.fill('cancelled.txt');
    await inline.press('Escape');
    await nested.waitFor();
    await nested.press('F2');
    await inline.fill('renamed.txt');
    await inline.press('Enter');
    await selected(primary, 'renamed.txt').waitFor();
    assert.equal(await readFile(path.join(workspace.directory, 'target/renamed.txt'), 'utf8'), 'First excerpt.');

    await row('target').hover();
    await row('target').getByRole('button', { name: '文件夹操作' }).click();
    await page.getByRole('menuitem', { name: '重命名', exact: true }).click();
    await inline.waitFor();
    assert.deepEqual(await inline.evaluate(el => [el.value, el.selectionStart, el.selectionEnd]), ['target', 0, 6]);
    await inline.press('Escape');

    const rootMove = patch();
    await drag(page, material(page, 'target/renamed.txt'), page.locator('.file-browser-tree'), { y: 0.85,
      during: () => page.locator('.file-browser-tree[data-drop-root="true"]').waitFor() });
    assert.deepEqual(await (await rootMove).json(), { path: 'target/renamed.txt', to: 'renamed.txt' });
    await primary.locator('[role="tab"][title="renamed.txt"]').waitFor();

    const external = await page.evaluateHandle(() => {
      const drag = new DataTransfer();
      drag.items.add(new File(['outside'], 'outside.txt'));
      return drag;
    });
    await primary.locator('.editor-document').dispatchEvent('dragover', { dataTransfer: external });
    assert.equal(await primary.locator('.editor-drop-zone').count(), 0);
    await external.dispose();
    const transfers = [];
    page.on('request', request => { if (request.method() === 'POST' && request.url().endsWith('/imports')) transfers.push(request.url()); });
    await drag(page, second, primary.locator('.editor-document'), { x: 0.9, during: async () => {
      await primary.locator('.editor-drop-zone[data-zone="split-right"]').waitFor();
      await writeFile(path.join(workspace.directory, 'renamed.txt'), 'Updated while dragging.');
      await primary.getByText('Updated while dragging.', { exact: true }).waitFor();
    } });
    await selected(secondary, 'second.txt').waitFor();
    const composer = page.locator('.composer-area');
    const chip = composer.locator('.composer-file');
    for (let i = 0; i < 2; i++) {
      await drag(page, second, composer.locator('textarea'), { during: () => composer.locator('.composer-drop-overlay').waitFor() });
      await chip.getByText('second.txt', { exact: true }).waitFor();
      await composer.locator('textarea:focus').waitFor();
    }
    assert.equal(await chip.count(), 1);
    assert.deepEqual(transfers, []);
    await assert.rejects(stat(path.join(workspace.directory, 'inbox')), { code: 'ENOENT' });
  } finally { await page.close(); }
}
