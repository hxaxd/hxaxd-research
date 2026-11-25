import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

async function selectText(content) {
  await content.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
}

async function emptyWorkspace(browser, server, width) {
  const workspace = await server.createWorkspace();
  await Promise.all([
    writeFile(path.join(workspace.directory, 'first.txt'), 'First excerpt.'),
    writeFile(path.join(workspace.directory, 'second.txt'), 'Second excerpt.'),
  ]);
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width, height: 850 } });
  page.setDefaultTimeout(10_000);
  try {
    await page.context().addCookies([{ name: 'research-locale', value: 'zh-CN', url: server.origin }]);
    await page.goto(server.origin + workspace.resource);
    return { page, workspace };
  } catch (error) {
    await page.close();
    throw error;
  }
}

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
  const { page, workspace } = await emptyWorkspace(browser, server, 1366);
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
  } finally {
    gate.resolve();
    await page.close();
  }
}

export async function checkConversationStreamRecovery(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
  try {
    await page.context().addCookies([{ name: 'research-locale', value: 'zh-CN', url: new URL(url).origin }]);
    const location = new URL(url);
    const streamUrl = location.origin + '/api' + location.pathname + '/conversations/' +
      location.searchParams.get('conversation') + '/events';
    const snapshot = { revision: 1, run: null, queue: [], error: null, messages: [] };
    const update = { type: 'update', from: 0, keep: 0, snapshot };
    const restored = { ...snapshot, messages: [{ id: 'reply', role: 'assistant', text: 'Recovered conversation' }] };
    let connections = 0;
    await page.route(streamUrl, route => {
      connections++;
      const events = connections === 1
        ? [{ type: 'snapshot', snapshot }, update]
        : [{ type: 'snapshot', snapshot: restored }, { type: 'snapshot', snapshot: null }];
      return route.fulfill({
        contentType: 'text/event-stream',
        body: events.map(event => 'data: ' + JSON.stringify(event) + '\n\n').join(''),
      });
    });

    await page.goto(url);
    await page.getByText('Recovered conversation', { exact: true }).waitFor();
    await page.getByRole('alert').filter({ hasText: '对话数据读取失败' }).waitFor();
    await assert.rejects(page.waitForRequest(streamUrl, { timeout: 1000 }), { name: 'TimeoutError' });
    assert.equal(connections, 2);
  } finally {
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
    await page.goto(url);
    const compose = page.getByRole('textbox', { name: '消息', exact: true });
    const draft = '在阅读原文后继续提问';
    await compose.fill(draft);
    if (hasTouch) await page.getByRole('button', { name: '材料', exact: true }).tap();
    else await page.getByRole('button', { name: '选择材料', exact: true }).click();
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
    await settings.getByRole('radio', { name: '深海蓝', exact: true }).check();
    await settings.getByRole('radio', { name: '暗色', exact: true }).check();
    const expectedSurface = await settings.locator('input[value="ink"] + span .palette-swatch i').last()
      .evaluate(el => getComputedStyle(el).backgroundColor);
    const paletteApplied = () => page.waitForFunction(color =>
      getComputedStyle(document.querySelector('.conversation-panel')).backgroundColor === color, expectedSurface);
    await paletteApplied();
    if (hasTouch) await settings.getByRole('button', { name: '关闭设置' }).tap();
    else await page.keyboard.press('Escape');
    await settings.waitFor({ state: 'hidden' });
    await trigger.and(page.locator(':focus')).waitFor();
    assert.equal(await compose.inputValue(), draft);
    assert.equal(await references.innerText(), '1');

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
