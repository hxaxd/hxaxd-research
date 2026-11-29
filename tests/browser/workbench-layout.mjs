import assert from 'node:assert/strict';

export async function checkLayout(browser, url) {
  for (const hasTouch of [false, true]) {
    const page = await browser.newPage({ hasTouch, locale: 'zh-CN', reducedMotion: 'reduce', viewport: { width: 705, height: 780 } });
    await page.goto(url);
    const draft = page.locator('.composer textarea');
    await draft.fill('布局切换中的草稿');
    await page.getByRole('button', { name: '设置', exact: true }).click();

    for (const [width, split] of [[705, true], [393, false], [1366, true], [619, false], [620, true], [705, true]]) {
      await page.setViewportSize({ width, height: 780 });
      await page.waitForFunction(split => {
        const dialog = document.querySelector('.settings-dialog');
        const nav = dialog?.querySelector('nav')?.getBoundingClientRect();
        const body = dialog?.querySelector('.settings-body')?.getBoundingClientRect();
        if (!nav || !body) return false;
        return split ? nav.right <= body.left : nav.bottom <= body.top;
      }, split);
      const dialog = page.getByRole('dialog');
      const navOverflow = await dialog.locator('.settings-nav').evaluate(el => el.scrollWidth - el.clientWidth);
      assert.ok(navOverflow <= 1, 'Settings navigation overflows at ' + width + 'px');
      for (const tab of ['外观', '模型', '技能', '助手', '常规']) {
        await dialog.getByRole('button', { name: tab, exact: true }).click();
        if (tab === '技能') await dialog.getByRole('switch', { name: 'skill-installer（内置）' }).waitFor();
        const overflow = await dialog.locator('.settings-page:visible').evaluate(el => el.scrollWidth - el.clientWidth);
        assert.ok(overflow <= 1, tab + ' overflows at ' + width + 'px');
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
    await page.evaluate(() => {
      delete visualViewport.height;
      visualViewport.dispatchEvent(new Event('resize'));
    });
    await scale.fill('100');
    await page.locator('.workbench-header').waitFor();
    await page.getByRole('button', { name: '关闭设置' }).click();
    assert.equal(await draft.inputValue(), '布局切换中的草稿');
    assert.ok((await page.locator('.reader-panel').boundingBox()).width >= 320);
    assert.ok((await page.locator('.conversation-panel').boundingBox()).width >= 300);
    for (const width of [705, 1366]) {
      await page.setViewportSize({ width, height: 780 });
      const toggle = page.locator('.workbench-header button[aria-controls="conversation-panel"]');
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const left = (await toggle.boundingBox()).x;
      const readerWidth = (await page.locator('.reader-panel').boundingBox()).width;
      await toggle.click();
      await page.waitForFunction(width => document.querySelector('.reader-panel').getBoundingClientRect().width > width + 1, readerWidth);
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      assert.ok(Math.abs((await toggle.boundingBox()).x - left) <= 1, 'Chat toggle moved when closing');
      await toggle.click();
      await page.waitForFunction(width => Math.abs(document.querySelector('.reader-panel').getBoundingClientRect().width - width) <= 1, readerWidth, { timeout: 3000 })
        .catch(async cause => { throw new Error(`At ${width}px (touch=${hasTouch}), reopening changed reader width from ${readerWidth} to ${(await page.locator('.reader-panel').boundingBox()).width}`, { cause }); });
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      assert.ok(Math.abs((await toggle.boundingBox()).x - left) <= 1, 'Chat toggle moved when opening');
    }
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
