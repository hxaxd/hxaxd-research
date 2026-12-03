import { writeFile } from 'node:fs/promises';
import path from 'node:path';

export { listenOnLoopback } from '../../support/loopback.mjs';
export { json } from '../../support/workbench-server.mjs';

export async function emptyWorkspace(browser, server, width, prepare, options) {
  const workspace = await server.createWorkspace();
  await Promise.all([
    writeFile(path.join(workspace.directory, 'first.txt'), 'First excerpt.'),
    writeFile(path.join(workspace.directory, 'second.txt'), 'Second excerpt.'),
  ]);
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width, height: 850 }, ...options });
  page.setDefaultTimeout(10_000);
  try {
    await page.context().addCookies([{ name: 'research-locale', value: 'zh-CN', url: server.origin }]);
    await prepare?.(page, workspace);
    await page.goto(server.origin + workspace.resource);
    return { page, workspace };
  } catch (error) {
    await page.close();
    throw error;
  }
}

export async function selectText(content) {
  await content.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
}
