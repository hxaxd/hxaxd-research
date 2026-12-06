import assert from 'node:assert/strict';

import { emptyWorkspace } from './helpers.mjs';

async function prepare(page, workspace, server) {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  for (const name of ['材料整理', '主题验收任务']) {
    const response = await server.api(workspace.resource + '/conversations', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: crypto.randomUUID(), name }),
    });
    assert.equal(response.status, 201, await response.text());
  }
}

const selectedTab = (page, name) => page.getByRole('tab', { name, selected: true });
const material = (page, name) => page.getByRole('button', { name, exact: true });

async function themeIs(page, mode, id, panel, radius = '20px') {
  await page.waitForFunction(({ mode, id, panel, radius }) => {
    const reader = document.querySelector('.reader-panel');
    const root = document.documentElement;
    return reader && root.dataset.theme === mode && root.dataset.palette === id
      && getComputedStyle(reader).backgroundColor === panel
      && getComputedStyle(root).getPropertyValue('--radius-composer').trim() === radius;
  }, { mode, id, panel, radius });
}

export async function checkCommandThemes(browser, server) {
  const { page } = await emptyWorkspace(browser, server, 1366, (page, workspace) => prepare(page, workspace, server));
  try {
    const palette = page.getByRole('dialog', { name: '命令面板' });
    const picker = page.getByRole('dialog', { name: '切换配色主题' });
    const press = key => page.keyboard.press(key);
    await themeIs(page, 'light', 'github-light', 'rgb(255, 255, 255)');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await press('Control+k');
    assert.equal(await palette.evaluate(el => getComputedStyle(el).animationName), 'none');
    assert.equal(await page.locator('.command-palette-overlay').evaluate(el => getComputedStyle(el).animationName), 'none');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await palette.getByRole('combobox').fill('主题验收');
    const task = palette.getByRole('option', { name: /主题验收任务/ });
    await task.getByRole('img').waitFor();
    await press('Enter');
    await page.locator('.conversation-name button').filter({ hasText: '主题验收任务' }).waitFor();

    await press('Control+p');
    await palette.waitFor();
    await press('Control+p');
    await palette.waitFor({ state: 'hidden' });
    await press('Control+p');
    await palette.getByRole('option', { name: /切换配色主题/ }).click();
    assert.equal(await picker.getByRole('option').count(), 40);
    await press('ArrowDown');
    await themeIs(page, 'light', 'catppuccin-latte', 'rgb(239, 241, 245)');
    await press('ArrowUp');
    await press('ArrowUp'); // Wrap from the first light theme to the end of the dark group.
    await themeIs(page, 'dark', 'kyoto-sumi', 'rgb(34, 35, 30)', '14px');
    const search = picker.getByRole('combobox');
    await search.fill('Swiss Grid');
    const swissGrid = picker.getByRole('option', { name: '瑞士网格', exact: true });
    await swissGrid.waitFor();
    assert.equal(await swissGrid.locator('.palette-swatch').getAttribute('data-radii'), 'sharp');
    await themeIs(page, 'light', 'swiss-grid', 'rgb(255, 255, 255)', '8px');
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem('research-theme'), localStorage.getItem('research-light-palette')]), [null, null]);
    await press('Escape');
    await picker.waitFor({ state: 'hidden' });
    await themeIs(page, 'light', 'github-light', 'rgb(255, 255, 255)');

    await press('Control+k');
    await palette.getByRole('option', { name: /切换配色主题/ }).waitFor();
    await press('Control+t');
    await picker.getByRole('combobox').fill('One Dark Pro');
    await themeIs(page, 'dark', 'one-dark-pro', 'rgb(40, 44, 52)');
    await press('Enter');
    await picker.waitFor({ state: 'hidden' });
    await themeIs(page, 'dark', 'one-dark-pro', 'rgb(40, 44, 52)');
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem('research-theme'), localStorage.getItem('research-palette')]), ['dark', 'one-dark-pro']);

    await press('Control+p');
    await palette.getByRole('combobox').fill('瑞士网格');
    await themeIs(page, 'light', 'swiss-grid', 'rgb(255, 255, 255)', '8px');
    await press('Enter');
    await palette.waitFor({ state: 'hidden' });
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem('research-theme'), localStorage.getItem('research-light-palette')]), ['light', 'swiss-grid']);
    await page.context().addCookies([{ name: 'research-locale', value: 'en', url: server.origin }]);
    await page.reload();
    await themeIs(page, 'light', 'swiss-grid', 'rgb(255, 255, 255)', '8px');
    const englishPalette = page.getByRole('dialog', { name: 'Command palette' });
    const englishPicker = page.getByRole('dialog', { name: 'Change color theme' });
    const openEnglishPicker = async () => {
      await press('Control+k');
      await englishPalette.getByRole('option', { name: /Change color theme/ }).waitFor();
      await press('Control+t');
    };
    await openEnglishPicker();
    await englishPicker.getByRole('combobox').fill('京都墨砚');
    await englishPicker.getByRole('option', { name: 'Kyoto Sumi', exact: true }).waitFor();
    await themeIs(page, 'dark', 'kyoto-sumi', 'rgb(34, 35, 30)', '14px');
    await press('Escape');
    await englishPicker.waitFor({ state: 'hidden' });
    await themeIs(page, 'light', 'swiss-grid', 'rgb(255, 255, 255)', '8px');
    await openEnglishPicker();
    await englishPicker.getByRole('combobox').fill('GitHub Light');
    await themeIs(page, 'light', 'github-light', 'rgb(255, 255, 255)');
    await press('Enter');
    await englishPicker.waitFor({ state: 'hidden' });
    await themeIs(page, 'light', 'github-light', 'rgb(255, 255, 255)');
  } finally {
    await page.close();
  }
}

async function panelsAre(page, materials, conversation) {
  await page.locator(`.workspace-shell[data-materials-open="${materials}"][data-conversation-open="${conversation}"]`).waitFor();
}

export async function checkWorkbenchShortcuts(browser, server) {
  const { page } = await emptyWorkspace(browser, server, 1366, (page, workspace) => prepare(page, workspace, server));
  try {
    const press = key => page.keyboard.press(key);
    await panelsAre(page, true, true);
    await press('Control+b');
    await panelsAre(page, false, true);
    await press('Alt+z');
    await panelsAre(page, false, false);
    await press('Alt+z');
    await panelsAre(page, false, true);
    await press('Control+b');
    await press('Alt+z');
    await panelsAre(page, false, false);
    await press('Alt+z');
    await panelsAre(page, true, true);
    await press('Control+j');
    await panelsAre(page, true, false);
    await press('Control+Shift+l');
    await panelsAre(page, true, true);
    const taskList = page.locator('.task-list-view');
    await taskList.waitFor();
    await press('Control+l');
    await page.locator('.composer textarea:focus').waitFor();
    await taskList.waitFor({ state: 'hidden' });

    await press('Control+Shift+f');
    await page.locator('.file-search input:focus').waitFor();
    await material(page, 'first.txt').click();
    await material(page, 'second.txt').click();
    await selectedTab(page, 'second.txt').waitFor();
    await press('Alt+1');
    await selectedTab(page, 'first.txt').waitFor();
    await press('Alt+2');
    await selectedTab(page, 'second.txt').waitFor();
    await press('Control+Backslash');
    await page.locator('[data-group=secondary]').getByRole('tab', { name: 'second.txt' }).waitFor();
    await press('Control+Shift+Backslash');
    await page.locator('[data-group=secondary]').waitFor({ state: 'detached' });
    await material(page, '编辑').click();
    await page.getByRole('textbox', { name: '文本内容' }).fill('Unsaved changes');
    await selectedTab(page, 'second.txt').focus();
    await press('Alt+w');
    const unsaved = page.getByRole('dialog', { name: '未保存的更改' });
    await unsaved.getByRole('button', { name: '放弃更改' }).click();
    await page.getByRole('tab', { name: 'second.txt' }).waitFor({ state: 'detached' });
    await unsaved.waitFor({ state: 'detached' });
    await selectedTab(page, 'first.txt').focus();
    await press('Alt+Shift+t');
    await selectedTab(page, 'second.txt').waitFor();
    // Alt shortcuts must leave the editor alone while the user is typing.
    await page.locator('.composer textarea').focus();
    await press('Alt+w');
    await selectedTab(page, 'second.txt').waitFor();

    const palette = page.getByRole('dialog', { name: '命令面板' });
    await press('Control+p');
    await palette.locator('[cmdk-group]').filter({ hasText: '最近打开' }).getByRole('option', { name: /first\.txt/ }).click();
    await selectedTab(page, 'first.txt').waitFor();
    await press('Control+/');
    const help = page.getByRole('dialog', { name: '快捷键一览' });
    for (const name of ['导航与面板', '阅读与标签', '对话与任务']) await help.getByRole('heading', { name }).waitFor();
    assert.ok((await help.locator('kbd').allTextContents()).includes('Ctrl+/'));
    await press('Control+k');
    assert.equal(await palette.count(), 0, 'A non-palette modal keeps the global palette shortcut inactive');
    await press('Escape');
    await help.waitFor({ state: 'hidden' });
    await press('Control+,');
    const settings = page.getByRole('dialog', { name: '设置' });
    await settings.waitFor();
    await press('Escape');
    await settings.waitFor({ state: 'hidden' });

    for (const [side, width, key] of [['materials', 248, 'ArrowRight'], ['conversation', 384, 'ArrowLeft']]) {
      const divider = page.locator(`.split-handle.${side}-handle`);
      await divider.press(key);
      assert.equal(await divider.getAttribute('aria-valuenow'), String(width + 16));
      await divider.dblclick();
      assert.equal(await divider.getAttribute('aria-valuenow'), String(width));
      assert.ok(Math.abs((await page.locator(`.${side}-panel`).boundingBox()).width - width) < 1);
    }
  } finally {
    await page.close();
  }
}
