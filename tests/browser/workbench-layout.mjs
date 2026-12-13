import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

import { emptyWorkspace } from './interactions/helpers.mjs';

export async function checkTypography(browser, server) {
  const filename = '研究设计与结果的对比分析.md';
  const { page } = await emptyWorkspace(browser, server, 320, async (_, workspace) => {
    await writeFile(path.join(workspace.directory, filename), '# 实验记录\n\n' + 'LongText'.repeat(40));
  }, { hasTouch: true, isMobile: true, viewport: { width: 320, height: 640 } });
  const tap = name => page.getByRole('button', { name, exact: true }).tap();
  const choose = async (name, value) => {
    await page.getByRole('combobox', { name }).tap();
    await page.getByRole('option', { name: value, exact: true }).tap();
  };
  try {
    await tap('设置');
    await tap('字体');
    await page.getByText('阅读', { exact: true }).tap();
    await choose('阅读字体', '自定义字体');
    await page.getByRole('textbox', { name: '本机已安装的字体名称' }).fill('Times New Roman');
    await page.getByRole('slider', { name: '文字缩放' }).fill('140');
    await page.getByRole('slider', { name: '行高' }).fill('200');
    await page.getByText('代码', { exact: true }).tap();
    await page.getByText('代码预览自动换行').tap();
    await tap('外观');
    await choose('界面圆角', '小圆角');
    await tap('关闭设置');
    await page.reload();
    await tap('材料');
    await tap(filename);
    const text = await page.locator('.document-markdown p').first().evaluate(el => {
      const { fontSize, fontFamily, lineHeight } = getComputedStyle(el);
      return { fontSize: parseFloat(fontSize), fontFamily, lineHeight: parseFloat(lineHeight) };
    });
    assert.match(text.fontFamily, /Times New Roman/);
    assert.ok(text.fontSize > 20 && Math.abs(text.lineHeight - 2 * text.fontSize) < 0.1);
    await page.locator('.mobile-header .text-edit-button').waitFor();
    const controls = await page.locator('.mobile-header button').evaluateAll(buttons =>
      buttons.map(button => button.getBoundingClientRect().toJSON()));
    for (const [index, rect] of controls.entries()) {
      assert.ok(rect.left >= 0 && rect.right <= 320 && rect.height >= 44);
      assert.ok(controls.slice(0, index).every(other => other.right <= rect.left || other.bottom <= rect.top));
    }
    await tap('源码');
    assert.ok(await page.locator('.text-preview pre').evaluate(el => el.scrollWidth <= el.clientWidth));
    await tap('返回聊天');
    await tap('设置');
    await tap('字体');
    await tap('重置字体与排版');
    await page.getByText('阅读', { exact: true }).tap();
    assert.equal(await page.getByRole('slider', { name: '文字缩放' }).inputValue(), '100');
    assert.equal(await page.getByRole('combobox', { name: '阅读字体' }).innerText(), '无衬线');
    await tap('外观');
    assert.equal(await page.getByRole('combobox', { name: '界面圆角' }).innerText(), '小圆角');
  } finally {
    await page.close();
  }
}

export async function checkLayout(browser, url) {
  for (const hasTouch of [false, true]) {
    const page = await browser.newPage({ hasTouch, locale: 'zh-CN', reducedMotion: 'reduce', viewport: { width: 705, height: 780 } });
    await page.goto(url);
    const draft = page.locator('.composer textarea');
    await draft.fill('布局切换中的草稿');
    await page.getByRole('button', { name: '设置', exact: true }).click();

    for (const [width, split] of [[705, true], [320, false], [393, false], [1366, true], [619, false], [620, true], [705, true]]) {
      await page.setViewportSize({ width, height: 780 });
      await page.waitForFunction(split => {
        const dialog = document.querySelector('.settings-dialog');
        const nav = dialog?.querySelector('nav')?.getBoundingClientRect();
        const body = dialog?.querySelector('.settings-body')?.getBoundingClientRect();
        if (!nav || !body) return false;
        return split ? nav.right <= body.left : nav.bottom <= body.top;
      }, split);
      const dialog = page.getByRole('dialog');
      assert.equal(await dialog.getByRole('combobox', { name: '设置分类' }).count(), 0);
      const navOverflow = await dialog.locator('.settings-nav').evaluate(el => el.scrollWidth - el.clientWidth);
      assert.ok(navOverflow <= 1, 'Settings navigation overflows at ' + width + 'px');
      for (const tab of ['字体', '外观', '模型', '技能', '助手', '常规']) {
        await dialog.getByRole('button', { name: tab, exact: true }).click();
        if (tab === '技能') await dialog.getByRole('switch', { name: 'skill-installer（内置）' }).waitFor();
        const overflow = await dialog.locator('.settings-page:visible').evaluate(el => el.scrollWidth - el.clientWidth);
        assert.ok(overflow <= 1, tab + ' overflows at ' + width + 'px');
        if (tab === '外观') {
          const lastTheme = dialog.getByText('京都墨砚', { exact: true });
          await lastTheme.scrollIntoViewIfNeeded();
          assert.ok(await lastTheme.evaluate(el => {
            const theme = el.getBoundingClientRect();
            const body = el.closest('.settings-page').getBoundingClientRect();
            return theme.left >= body.left && theme.right <= body.right;
          }), 'The last theme is clipped at ' + width + 'px');
        }
      }
    }
    const scale = page.getByRole('slider', { name: '界面缩放' });
    await scale.fill('125');
    await page.locator('.mobile-header').waitFor();
    await page.waitForFunction(() => {
      const nav = document.querySelector('.settings-nav').getBoundingClientRect();
      return nav.bottom <= document.querySelector('.settings-body').getBoundingClientRect().top;
    });
    await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { configurable: true, value: 400 });
      visualViewport.dispatchEvent(new Event('resize'));
    });
    const bounds = await page.getByRole('dialog').boundingBox();
    assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 401, 'Settings extend behind the keyboard');
    const categories = page.getByRole('combobox', { name: '设置分类' });
    await categories.selectOption({ label: '字体' });
    await page.getByRole('combobox', { name: '界面字体' }).waitFor();
    await categories.selectOption({ label: '常规' });
    await page.evaluate(() => {
      delete visualViewport.height;
      visualViewport.dispatchEvent(new Event('resize'));
    });
    await scale.fill('100');
    const desktop = page.locator('.desktop-workbench');
    await desktop.waitFor();
    await page.getByRole('button', { name: '关闭设置' }).click();
    assert.equal(await draft.inputValue(), '布局切换中的草稿');
    assert.ok((await page.locator('.reader-panel').boundingBox()).width >= 320);
    assert.ok((await page.locator('.conversation-panel').boundingBox()).width >= 300);
    const toggle = desktop.locator('button[aria-controls="conversation-panel"]');
    const chatActionXs = () => desktop.locator('.conversation-header-actions button').evaluateAll(buttons =>
      buttons.map(button => button.getBoundingClientRect().x));
    for (const width of [705, 1366]) {
      await page.setViewportSize({ width, height: 780 });
      if (width === 1366) await desktop.locator('.materials-header').waitFor();
      await toggle.waitFor();
      const openedXs = await chatActionXs();
      assert.equal(openedXs.length, 3);
      const readerWidth = (await page.locator('.reader-panel').boundingBox()).width;
      await toggle.click();
      await page.waitForFunction(width => document.querySelector('.reader-panel').getBoundingClientRect().width > width + 1, readerWidth);
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      const bare = desktop.locator('.editor-pane-header[data-bare="true"]');
      await bare.waitFor();
      assert.equal(await bare.evaluate(el => getComputedStyle(el).borderBottomWidth), '0px');
      await bare.getByRole('button', { name: '设置', exact: true }).waitFor();
      const closedXs = await chatActionXs();
      assert.equal(closedXs.length, 3);
      assert.ok(closedXs.every((x, i) => Math.abs(x - openedXs[i]) <= 1), 'Chat actions moved when closing');
      await toggle.click();
      await page.waitForFunction(width => Math.abs(document.querySelector('.reader-panel').getBoundingClientRect().width - width) <= 1, readerWidth, { timeout: 3000 })
        .catch(async cause => { throw new Error(`At ${width}px (touch=${hasTouch}), reopening changed reader width from ${readerWidth} to ${(await page.locator('.reader-panel').boundingBox()).width}`, { cause }); });
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      assert.ok((await chatActionXs()).every((x, i) => Math.abs(x - closedXs[i]) <= 1), 'Chat actions moved when opening');
    }
    await desktop.getByRole('button', { name: 'notes.txt', exact: true }).click();
    const headers = desktop.locator('.materials-header, .editor-pane-header, .conversation-header');
    await desktop.locator('.editor-pane-header:not([data-bare])').waitFor();
    const metrics = await headers.evaluateAll(elements => elements.map(el => {
      const { bottom, height } = el.getBoundingClientRect();
      const buttons = Array.from(el.querySelectorAll('button'), button => {
        const { width, height } = button.getBoundingClientRect();
        return Math.min(width, height);
      });
      return { bottom, height, buttons };
    }));
    assert.equal(metrics.length, 3);
    for (const { bottom, height, buttons } of metrics) {
      assert.ok(Math.abs(bottom - metrics[0].bottom) <= 1, 'Pane header bottoms are not aligned');
      assert.ok(Math.abs(height - (hasTouch ? 46 : 38)) <= 1, 'Unexpected pane header height');
      if (hasTouch) assert.ok(buttons.every(size => size >= 44), 'Pane header button is too small for touch');
    }
    const toolbarMetrics = await desktop.locator('.file-browser-toolbar').evaluate((el, touch) => {
      const panel = el.closest('.materials-panel').getBoundingClientRect();
      const search = el.querySelector('.file-search').getBoundingClientRect();
      const buttons = Array.from(el.querySelectorAll('.file-browser-actions button'), b => b.getBoundingClientRect());
      return {
        overflow: el.scrollWidth - el.clientWidth,
        searchWidth: search.width,
        sameRow: buttons.every(b => Math.abs((b.top + b.height / 2) - (search.top + search.height / 2)) <= 2),
        insidePanel: buttons.every(b => b.right <= panel.right + 1),
        minButton: Math.min(...buttons.map(b => Math.min(b.width, b.height))),
        touch,
      };
    }, hasTouch);
    assert.ok(toolbarMetrics.overflow <= 1, 'File toolbar overflows: ' + JSON.stringify(toolbarMetrics));
    assert.ok(toolbarMetrics.insidePanel, 'File toolbar clips outside materials panel');
    assert.ok(toolbarMetrics.searchWidth >= 100, 'File search is too narrow: ' + toolbarMetrics.searchWidth);
    if (!hasTouch) assert.ok(toolbarMetrics.sameRow, 'File search and actions should share one row on desktop');
    else assert.ok(toolbarMetrics.minButton >= 44, 'File toolbar button is too small for touch');

    const beforeTaskXs = await chatActionXs();
    const taskToggle = desktop.locator('.conversation-header .task-list-toggle');
    const toggleBox = await taskToggle.boundingBox();
    await taskToggle.click();
    await desktop.locator('.task-list-view').waitFor();
    assert.equal(await desktop.locator('.task-list-view header').count(), 0);
    const backButton = desktop.locator('.conversation-header').getByRole('button', { name: '返回对话', exact: true });
    await backButton.waitFor();
    const backBox = await backButton.boundingBox();
    assert.ok(Math.abs(backBox.x - toggleBox.x) <= 1 && Math.abs(backBox.y - toggleBox.y) <= 1, 'Task back button shifted from toggle');
    assert.ok((await chatActionXs()).every((x, i) => Math.abs(x - beforeTaskXs[i]) <= 1), 'Chat actions moved in task list view');
    await backButton.click();
    await desktop.locator('.task-list-view').waitFor({ state: 'hidden' });

    await desktop.locator('.materials-header button[aria-controls="materials-panel"]').click();
    const expandMaterials = desktop.locator('.editor-pane-leading button[aria-controls="materials-panel"][aria-expanded="false"]');
    await expandMaterials.click();
    await desktop.locator('.materials-header button[aria-expanded="true"][aria-controls="materials-panel"]').waitFor();
    await desktop.getByRole('button', { name: '并排对照', exact: true }).click();
    await desktop.locator('.editor-groups[data-split="true"]').waitFor();
    const splitXs = await chatActionXs();
    await toggle.click();
    const secondaryToggle = desktop.locator('[data-group="secondary"] .editor-pane-trailing button[aria-controls="conversation-panel"]');
    await secondaryToggle.waitFor();
    assert.ok((await chatActionXs()).every((x, i) => Math.abs(x - splitXs[i]) <= 1), 'Chat actions moved with split panes');
    await secondaryToggle.click();
    await desktop.locator('.conversation-header button[aria-expanded="true"][aria-controls="conversation-panel"]').waitFor();
    if (!hasTouch) {
      const divider = page.locator('[role="separator"][aria-controls="conversation-panel"]');
      const before = Number(await divider.getAttribute('aria-valuenow'));
      await divider.press('ArrowLeft');
      assert.equal(Number(await divider.getAttribute('aria-valuenow')), before + 16);
      const bounds = await divider.boundingBox();
      const x = bounds.x + bounds.width / 2;
      const y = bounds.y + bounds.height / 2;
      await divider.evaluate(el => el.addEventListener('gotpointercapture', event => {
        el.releasePointerCapture(event.pointerId);
      }, { once: true }));
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 50, y, { steps: 3 });
      await page.locator('[data-layout-moving]').waitFor({ state: 'detached', timeout: 3000 });
      await page.mouse.up();
      assert.equal(Number(await divider.getAttribute('aria-valuenow')), before + 16);
      assert.equal(await draft.inputValue(), '布局切换中的草稿');
    }
    await page.close();
  }
}
