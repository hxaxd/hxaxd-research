import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

import { emptyWorkspace } from './helpers.mjs';

export async function checkEditorTabsAndSplit(browser, server) {
  const { page, workspace } = await emptyWorkspace(browser, server, 1366);
  const write = (name, contents) => writeFile(path.join(workspace.directory, name), contents);
  try {
    await Promise.all([write('paper.md', '# Left document\n\n' + 'Paragraph.\n\n'.repeat(80)), write('comparison.html', '<h1>Right document</h1>')]);
    await page.goto(server.origin + workspace.resource);
    const reader = page.locator('.reader-panel');
    const primary = reader.locator('[data-group=primary]');
    const secondary = reader.locator('[data-group=secondary]');
    const material = name => page.getByRole('button', { name, exact: true });
    const selected = (group, name) => group.getByRole('tab', { name, selected: true });
    const divider = reader.getByRole('separator');
    await material('paper.md').click();
    await material('first.txt').click();
    await selected(primary, 'first.txt').waitFor();
    await primary.getByRole('tab', { name: 'paper.md' }).click();
    await page.goBack();
    await selected(primary, 'first.txt').waitFor();
    await page.goForward();
    await primary.getByRole('heading', { name: 'Left document' }).waitFor();
    await primary.getByRole('tab', { name: 'first.txt' }).click({ button: 'middle' });
    await primary.getByRole('tab', { name: 'first.txt' }).waitFor({ state: 'detached' });
    await material('second.txt').click();
    await primary.getByRole('button', { name: '关闭 second.txt' }).click();
    await selected(primary, 'paper.md').waitFor();

    await primary.getByRole('button', { name: '并排对照', exact: true }).click();
    await selected(secondary, 'paper.md').waitFor();
    await secondary.getByRole('button', { name: '源码', exact: true }).click();
    await secondary.locator('.text-preview').getByText(/# Left document/).waitFor();
    await primary.getByRole('heading', { name: 'Left document' }).waitFor();
    await secondary.getByRole('button', { name: '关闭 paper.md' }).click();
    await secondary.waitFor({ state: 'detached' });

    const row = page.locator('.file-leaf').filter({ has: material('comparison.html') });
    await row.hover();
    await row.getByRole('button', { name: '在右侧并排打开' }).click();
    await divider.waitFor();
    const html = secondary.frameLocator('iframe');
    await html.getByRole('heading', { name: 'Right document' }).waitFor();
    await secondary.locator('.reader-tools').getByRole('button', { name: '运行 HTML 脚本', exact: true }).waitFor();
    await primary.getByRole('button', { name: '预览', exact: true, pressed: true }).waitFor();
    await primary.locator('.reader-tools').getByRole('button', { name: '编辑', exact: true }).waitFor();
    assert.equal(await primary.locator('.reader-tools').getByRole('button', { name: '运行 HTML 脚本', exact: true }).count(), 0);
    await secondary.locator('.reader-tools').getByRole('button', { name: '编辑', exact: true }).click();
    await secondary.getByRole('textbox', { name: '文本内容' }).waitFor();
    await primary.getByRole('heading', { name: 'Left document' }).waitFor();
    await secondary.locator('.reader-tools').getByRole('button', { name: '退出编辑', exact: true }).click();
    await html.getByRole('heading', { name: 'Right document' }).waitFor();
    await divider.press('End');
    assert.equal(await divider.getAttribute('aria-valuenow'), '75');
    const grip = await divider.boundingBox();
    await page.mouse.move(grip.x, grip.y + 80);
    await page.mouse.down();
    await page.mouse.move(grip.x - 90, grip.y + 80, { steps: 4 });
    await page.mouse.up();
    assert.ok(Number(await divider.getAttribute('aria-valuenow')) < 75);
    await divider.dblclick();
    assert.equal(await divider.getAttribute('aria-valuenow'), '50');
    const markdown = primary.locator('.document-markdown');
    await markdown.evaluate(node => { node.dataset.retained = 'true'; node.scrollTop = 350; });
    await write('comparison.html', '<h1>Updated right document</h1>');
    await html.getByRole('heading', { name: 'Updated right document' }).waitFor();
    assert.equal(await markdown.getAttribute('data-retained'), 'true');
    assert.equal(await markdown.evaluate(node => node.scrollTop), 350);

    // Keep a second left tab open while the right tab is focused and persisted.
    await primary.getByRole('tab', { name: 'paper.md' }).click();
    await material('first.txt').click();
    await primary.getByRole('tab', { name: 'paper.md' }).click();
    await secondary.getByRole('tab', { name: 'comparison.html' }).click();
    await page.waitForURL(url => url.searchParams.get('file') === 'comparison.html');
    await page.reload();
    await divider.waitFor();
    await selected(primary, 'paper.md').waitFor();
    await primary.getByRole('tab', { name: 'first.txt', selected: false }).waitFor();
    await selected(secondary, 'comparison.html').waitFor();
    await html.getByRole('heading', { name: 'Updated right document' }).waitFor();
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);

    await primary.getByRole('tab', { name: 'paper.md' }).click();
    await material('comparison.html').click();
    const htmlTools = group => group.locator('.reader-tools').getByRole('button', { name: '运行 HTML 脚本', exact: true });
    await htmlTools(primary).waitFor();
    await htmlTools(secondary).waitFor();
    await primary.getByRole('button', { name: '源码', exact: true }).click();
    await htmlTools(primary).waitFor({ state: 'detached' });
    await htmlTools(secondary).waitFor();
    await primary.getByRole('button', { name: '关闭 comparison.html' }).click();
    await selected(primary, 'first.txt').waitFor();
    await primary.getByRole('tab', { name: 'paper.md' }).click();
    await secondary.getByRole('tab', { name: 'comparison.html' }).click();

    await page.setViewportSize({ width: 393, height: 850 });
    await divider.waitFor({ state: 'detached' });
    await page.locator('.mobile-header .reader-tools').getByRole('button', { name: '运行 HTML 脚本', exact: true }).waitFor();
    await secondary.getByRole('button', { name: '切换到主阅读窗格' }).click();
    await primary.getByRole('tablist').waitFor();
    await secondary.waitFor({ state: 'hidden' });
    await page.setViewportSize({ width: 1366, height: 850 });
    await divider.waitFor();
    await secondary.getByRole('button', { name: '关闭 comparison.html' }).click();
    await divider.waitFor({ state: 'detached' });
    await primary.getByRole('heading', { name: 'Left document' }).waitFor();
  } finally {
    await page.close();
  }
}
