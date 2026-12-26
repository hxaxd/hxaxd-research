import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';

import { emptyWorkspace, selectText } from './helpers.mjs';

async function quoteMaterial(page, filename, excerpt) {
  await page.getByRole('button', { name: filename, exact: true }).click();
  await selectText(page.getByText(excerpt, { exact: true }));
  await page.getByRole('button', { name: '引用选段', exact: true }).click();
}

export async function checkFirstConversationAfterGoingBack(browser, server) {
  const { page } = await emptyWorkspace(browser, server, 393);
  try {
    await page.getByRole('button', { name: '材料', exact: true }).click();
    await quoteMaterial(page, 'first.txt', 'First excerpt.');
    const reference = page.getByRole('button', { name: '待发送引用（1）' });
    await reference.waitFor();

    await page.goBack();
    await page.waitForURL(url => url.searchParams.has('file') && !url.searchParams.has('pane'));
    await page.goBack();
    await page.waitForURL(url => url.searchParams.get('pane') === 'materials');
    assert.equal(new URL(page.url()).searchParams.get('conversation'), null);
    await page.getByRole('button', { name: '返回聊天', exact: true }).click();
    await reference.waitFor();
  } finally {
    await page.close();
  }
}

export async function checkConcurrentFirstQuotes(browser, server) {
  const { page, workspace } = await emptyWorkspace(browser, server, 1366, async (_page, workspace) => {
    const pdf = await PDFDocument.create();
    pdf.addPage([320, 400]).drawRectangle({ x: 20, y: 300, width: 180, height: 70 });
    await writeFile(path.join(workspace.directory, 'figure.pdf'), await pdf.save());
  });
  const endpoint = server.origin + '/api' + workspace.resource + '/conversations';
  const gate = Promise.withResolvers();
  try {
    await page.route(endpoint, async route => {
      if (route.request().method() === 'POST') await gate.promise;
      await route.continue();
    });
    const firstRequest = page.waitForRequest(request => request.url() === endpoint && request.method() === 'POST');
    await quoteMaterial(page, 'first.txt', 'First excerpt.');
    await firstRequest;
    await quoteMaterial(page, 'second.txt', 'Second excerpt.');
    gate.resolve();

    const references = page.getByRole('button', { name: '待发送引用（2）' });
    await references.click();
    const excerpts = page.getByRole('dialog', { name: '待发送引用（2）' });
    assert.deepEqual(await excerpts.getByRole('blockquote').allTextContents(), ['First excerpt.', 'Second excerpt.']);

    const response = await server.api(workspace.resource + '/conversations');
    assert.equal(response.status, 200);
    const conversations = await response.json();
    assert.deepEqual(conversations.map(item => item.id), [new URL(page.url()).searchParams.get('conversation')]);

    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'figure.pdf', exact: true }).click();
    const canvas = page.locator('.pdfViewer canvas').first();
    await canvas.waitFor();
    await page.getByRole('button', { name: '阅读设置', exact: true }).click();
    await page.getByRole('menuitem', { name: '框选引用', exact: true }).click();
    const bounds = await canvas.boundingBox();
    await page.mouse.move(bounds.x + 30, bounds.y + 35);
    await page.mouse.down();
    await page.mouse.move(bounds.x + 150, bounds.y + 110, { steps: 4 });
    await page.mouse.up();
    await page.getByRole('button', { name: '加入对话', exact: true }).click();
    const image = page.locator('.composer-clip').getByRole('img', { name: /figure\.pdf.*1/ });
    await image.waitFor();
    const size = await image.evaluate(async img => { await img.decode(); return [img.naturalWidth, img.naturalHeight]; });
    assert.ok(size.every(value => value > 8));
    assert.match(await image.getAttribute('src'), /^data:image\/png;base64,/);
  } finally {
    gate.resolve();
    await page.close();
  }
}

export async function checkHtmlTrustDialog(browser, server) {
  const source = '<p id="content">Static HTML</p><img src="chart.svg"><a href="../first.txt">Notes</a>' +
    '<script>document.querySelector("#content").textContent = "Interactive HTML"</script>';
  const { page } = await emptyWorkspace(browser, server, 1366, async (_, workspace) => {
    const directory = path.join(workspace.directory, 'web');
    await mkdir(directory);
    await writeFile(path.join(directory, 'demo.html'), source);
    await writeFile(path.join(directory, 'chart.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="24"/>');
  });
  const image = Promise.withResolvers();
  try {
    await page.route('**/preview/web/chart.svg', async route => {
      await image.promise;
      await route.continue();
    }, { times: 1 });
    let sourceReads = 0;
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.searchParams.get('path') === 'web/demo.html' && url.searchParams.get('format') === 'text') sourceReads++;
    });
    await page.getByRole('button', { name: 'web', exact: true }).click();
    await page.getByRole('button', { name: 'demo.html', exact: true }).click();
    const frame = page.frameLocator('iframe.html-preview');
    const run = page.getByRole('button', { name: '运行 HTML 脚本', exact: true });
    const dialog = page.getByRole('dialog', { name: '运行 HTML 脚本？' });
    const content = frame.getByText('Static HTML', { exact: true });
    const quote = page.getByRole('button', { name: '引用选段', exact: true });
    await selectText(content);
    image.resolve();
    await quote.waitFor();
    await page.getByRole('button', { name: '取消选段', exact: true }).click();
    await quote.waitFor({ state: 'hidden' });
    assert.equal(await content.evaluate(el => el.ownerDocument.getSelection().rangeCount), 0);

    await selectText(content);
    await quote.waitFor();
    await content.evaluate(el => el.ownerDocument.getSelection().removeAllRanges());
    await quote.waitFor({ state: 'hidden' });
    await run.click();
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await run.and(page.locator(':focus')).waitFor();
    await frame.getByText('Static HTML').waitFor();
    await run.click();
    await dialog.getByRole('button', { name: '运行脚本', exact: true }).click();
    await frame.getByText('Interactive HTML').waitFor();
    assert.equal(await frame.locator('img').evaluate(image => image.decode().then(() => image.naturalWidth)), 48);
    await page.getByRole('button', { name: '停止 HTML 脚本' }).click();
    await frame.getByText('Static HTML').waitFor();
    assert.equal(sourceReads, 0);
    await page.getByRole('button', { name: '编辑', exact: true }).click();
    assert.equal(await page.getByRole('textbox', { name: '文本内容' }).inputValue(), source);
    assert.equal(sourceReads, 1);
    await page.getByRole('button', { name: '退出编辑' }).click();
    await frame.getByRole('link', { name: 'Notes' }).click();
    await page.getByText('First excerpt.', { exact: true }).waitFor();
  } finally {
    image.resolve();
    await page.close();
  }
}

export async function checkReadingWorkflow(browser, url) {
  for (const hasTouch of [false, true]) {
    const page = await browser.newPage({
      locale: 'zh-CN', colorScheme: 'light', hasTouch,
      reducedMotion: hasTouch ? 'reduce' : 'no-preference',
      viewport: { width: hasTouch ? 393 : 1366, height: 850 },
    });
    const context = page.context();
    await context.addCookies([{ name: 'research-locale', value: 'zh-CN', url: new URL(url).origin }]);
    let speechRequests = 0;
    const speechUrl = new URL('/api/speech', url).href;
    page.on('request', request => { if (request.url() === speechUrl) speechRequests++; });
    const speech = page.waitForResponse(speechUrl);
    await page.goto(url);
    assert.equal((await speech).status(), 200);
    const compose = page.getByRole('textbox', { name: '消息', exact: true });
    const draft = '在阅读原文后继续提问';
    await compose.fill(draft);
    if (hasTouch) await page.getByRole('button', { name: '材料', exact: true }).tap();
    else await page.getByRole('button', { name: '浏览材料', exact: true }).click();
    const search = page.getByRole('searchbox');
    await search.fill('notes.txt');
    await page.getByRole('button', { name: 'notes.txt', exact: true }).click();
    const source = page.getByText('Study material for the reading workflow.', { exact: true });
    await selectText(source);
    await page.getByRole('button', { name: '引用选段', exact: true }).click();
    await compose.waitFor();
    if (!hasTouch) await compose.and(page.locator(':focus')).waitFor();
    assert.equal(await compose.inputValue(), draft);
    const references = page.getByRole('button', { name: '待发送引用（1）' });
    await references.click();
    const excerpts = page.getByRole('dialog', { name: '待发送引用（1）' });
    assert.equal((await excerpts.getByRole('blockquote').innerText()).trim(), 'Study material for the reading workflow.');
    if (hasTouch) await references.tap();
    else await page.keyboard.press('Escape');
    await excerpts.waitFor({ state: 'hidden' });

    const trigger = page.getByRole('button', { name: '选择模型', exact: true });
    await trigger.click();
    const models = page.getByRole('group', { name: '可用模型' });
    await models.getByRole('button', { name: /纯文本模型/ }).click();
    await models.getByRole('button', { name: /纯文本模型/, pressed: true }).waitFor();
    await page.getByRole('textbox', { name: '搜索模型' }).fill('__no_matching_model__');
    await models.getByText('无匹配模型', { exact: true }).waitFor();
    assert.equal(await models.getByRole('button').count(), 0);
    await page.getByRole('button', { name: '模型设置', exact: true }).click();
    const settings = page.getByRole('dialog', { name: '设置', exact: true });
    await settings.locator('.model-settings').waitFor();
    await page.waitForFunction(() => !!document.activeElement?.closest('.settings-dialog'));
    await settings.getByRole('button', { name: '外观', exact: true }).click();
    await settings.getByRole('radio', { name: 'Tokyo Night', exact: true }).check();
    await settings.getByRole('radio', { name: '暗色', exact: true }).check();
    assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), '#16161e');
    const expectedSurface = await settings.locator('input[value="tokyo-night"] + span .palette-swatch i').last()
      .evaluate(el => getComputedStyle(el).backgroundColor);
    const paletteApplied = () => page.waitForFunction(color =>
      getComputedStyle(document.querySelector('.conversation-panel')).backgroundColor === color, expectedSurface);
    await paletteApplied();
    assert.equal(await settings.locator('.assistant-settings').count(), 0);
    const assistant = settings.getByRole('button', { name: '助手', exact: true });
    await assistant.click();
    const prompt = settings.locator('#assistant-prompt');
    await prompt.fill('Unsaved assistant prompt');
    await settings.getByRole('button', { name: '外观', exact: true }).click();
    await prompt.waitFor({ state: 'hidden' });
    await assistant.click();
    assert.equal(await prompt.inputValue(), 'Unsaved assistant prompt');
    if (hasTouch) await settings.getByRole('button', { name: '关闭设置' }).tap();
    else await page.keyboard.press('Escape');
    await settings.waitFor({ state: 'hidden' });
    await trigger.and(page.locator(':focus')).waitFor();
    assert.equal(await compose.inputValue(), draft);
    assert.equal(await references.innerText(), '1');
    assert.equal(speechRequests, 1, 'opening model settings should reuse speech settings');

    if (hasTouch) {
      await page.getByRole('button', { name: '材料', exact: true }).tap();
      await page.getByRole('button', { name: '材料操作' }).tap();
      await page.getByRole('menuitem', { name: '命令面板' }).tap();
    } else {
      await compose.focus();
      await page.keyboard.press('Control+k');
    }
    const commands = page.getByRole('dialog', { name: '命令面板' });
    await commands.locator('input').fill('notes.txt');
    await commands.getByRole('option', { name: /notes\.txt/ }).waitFor();
    if (hasTouch) await commands.getByRole('button', { name: '关闭', exact: true }).tap();
    else await page.keyboard.press('Escape');
    await commands.waitFor({ state: 'hidden' });
    if (hasTouch) await page.getByRole('button', { name: '返回聊天' }).tap();
    assert.equal(await compose.inputValue(), draft);
    await page.reload();
    await page.locator('.conversation-panel').waitFor();
    await paletteApplied();
    await context.close();
  }
}
