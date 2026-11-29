import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { listenOnLoopback } from '../support/loopback.mjs';
import { json, startWorkbenchServer } from '../support/workbench-server.mjs';

export async function checkSkillSettings(browser, url) {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1366, height: 850 } });
  page.setDefaultTimeout(15_000);
  try {
    await page.goto(url);
    const documentId = await page.evaluate(() => (window.skillTestDocument = crypto.randomUUID()));
    const draft = page.locator('.composer textarea');
    const settings = page.getByRole('button', { name: '设置', exact: true });
    const dialog = page.getByRole('dialog');
    const closeSettings = () => dialog.getByRole('button', { name: '关闭设置' }).click();
    const openSkills = async () => {
      await settings.click();
      await dialog.getByRole('button', { name: '技能', exact: true }).click();
    };
    const refresh = () => page.waitForResponse(response => response.url().includes('/api/settings/skills?workspaceId=')
      && response.request().method() === 'GET' && response.ok());
    const installer = page.getByRole('option', { name: /\/skill:skill-installer/ });
    await draft.fill('/');
    await installer.waitFor();
    await openSkills();
    const toggle = dialog.getByRole('switch', { name: 'skill-installer（内置）' });
    await toggle.waitFor();
    assert.equal(await toggle.isChecked(), true);
    let refreshed = refresh();
    await toggle.press('Space');
    await refreshed;
    await closeSettings();
    await installer.waitFor({ state: 'hidden' });
    await openSkills();
    await toggle.waitFor();
    assert.equal(await toggle.isChecked(), false);
    refreshed = refresh();
    await toggle.press('Space');
    await refreshed;
    await closeSettings();
    await installer.waitFor();

    const installed = page.getByRole('option', { name: /\/skill:browser-notes/ });
    assert.equal(await installed.count(), 0);
    await draft.fill('/skill:skill-installer [INSTALL-SKILL]');
    refreshed = refresh();
    await page.getByRole('button', { name: '发送消息', exact: true }).click();
    await refreshed;
    await draft.fill('/skill:browser');
    await installed.waitFor();
    await openSkills();
    await dialog.getByRole('button', { name: '删除 browser-notes', exact: true }).click();
    refreshed = refresh();
    await dialog.getByRole('button', { name: '删除', exact: true }).click();
    await refreshed;
    await closeSettings();
    await installed.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => window.skillTestDocument), documentId);
  } finally {
    await page.close();
  }
}

async function selectText(content) {
  await content.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
}

async function emptyWorkspace(browser, server, width, prepare) {
  const workspace = await server.createWorkspace();
  await Promise.all([
    writeFile(path.join(workspace.directory, 'first.txt'), 'First excerpt.'),
    writeFile(path.join(workspace.directory, 'second.txt'), 'Second excerpt.'),
  ]);
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width, height: 850 } });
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
    assert.equal(await primary.locator('.reader-tools button').count(), 0);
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

export async function checkFloatingVoice(browser, server, model) {
  const transcript = '请解释当前阅读材料';
  let uploads = 0;
  const speech = createServer(async (request, response) => {
    let bytes = 0;
    for await (const chunk of request) bytes += chunk.length;
    if (request.url !== '/v1/audio/transcriptions' || !bytes) { response.writeHead(400).end(); return; }
    uploads++;
    response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ text: transcript }));
  });
  const origin = await listenOnLoopback(speech);
  let connectionId, page;
  try {
    const connection = await server.api('/speech/connections', json('POST', {
      name: 'Test voice', protocol: 'file', baseUrl: origin + '/v1', model: 'test-speech', key: 'test-only-key',
    }));
    assert.equal(connection.status, 200);
    connectionId = (await connection.json()).activeId;
    ({ page } = await emptyWorkspace(browser, server, 1366, page => page.addInitScript(() => {
      // A generated audio track avoids a physical microphone and exercises the real MediaRecorder.
      navigator.mediaDevices.getUserMedia = async () => {
        const context = new AudioContext();
        const source = context.createOscillator();
        const destination = source.connect(context.createMediaStreamDestination());
        source.start();
        const [track] = destination.stream.getAudioTracks();
        const stop = track.stop.bind(track);
        track.stop = () => { stop(); void context.close(); };
        return destination.stream;
      };
    })));
    await page.getByRole('button', { name: 'first.txt', exact: true }).click();
    const comparison = page.locator('.file-leaf').filter({ has: page.getByRole('button', { name: 'second.txt', exact: true }) });
    await comparison.hover();
    await comparison.getByRole('button', { name: '在右侧并排打开' }).click();
    await page.getByRole('tab', { name: 'first.txt' }).click();
    await page.getByRole('button', { name: '收起对话栏' }).click();
    const mic = page.getByRole('button', { name: '快捷语音提问' });
    const confirm = page.getByRole('button', { name: '完成录音并发送' });
    await mic.click();
    await page.locator('.quick-voice').getByRole('button', { name: '取消录音' }).click();
    await mic.click();
    await page.locator('.quick-voice time').getByText('0:01', { exact: true }).waitFor();
    const sent = page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith('/messages'));
    await confirm.click();
    const { id, ...input } = (await sent).postDataJSON();
    assert.match(id, /^[0-9a-f-]{36}$/i);
    assert.deepEqual(input, {
      text: transcript, reading: { path: 'first.txt' }, secondaryReading: { path: 'second.txt' },
      model: 'test/test-model', thinkingLevel: 'off', queueIfBusy: true,
    });
    const status = page.getByRole('button', { name: '已回答 · 查看对话' });
    await status.waitFor().catch(async error => {
      const url = (await sent).url().replace(/\/messages$/, '');
      const snapshot = await fetch(url, { signal: AbortSignal.timeout(3000) }).then(response => response.text()).catch(String);
      throw new Error(`Quick voice failed to report completion: ${await page.locator('.quick-voice').allTextContents()}; ${snapshot}`, { cause: error });
    });
    assert.equal(uploads, 1);
    assert.match(model.userTurns.at(-1), /first\.txt[\s\S]+对照阅读文档：[\s\S]+second\.txt/);
    await status.click();
    await page.locator('.conversation-panel').getByText('测试回答', { exact: true }).waitFor();
    await page.locator('.conversation-panel').getByText(transcript, { exact: true }).waitFor();
    await page.locator('.quick-voice').waitFor({ state: 'detached' });
  } finally {
    await page?.close();
    if (connectionId) await server.api('/speech/connections/' + connectionId, { method: 'DELETE' });
    speech.closeAllConnections();
    await new Promise(resolve => speech.close(resolve));
  }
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
      await page.route(server.origin + '/api' + workspace.resource + '/files/events', route =>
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

export async function checkModelRefreshRaces(browser) {
  const server = await startWorkbenchServer();
  const release = Promise.withResolvers();
  let page;
  try {
    await writeFile(path.join(server.dataDir, 'pi', 'auth.json'), JSON.stringify({ deepseek: { type: 'api_key', key: 'test-only-key' } }));
    const [speechBefore, modelsBefore] = await Promise.all(['/speech', '/models'].map(async resource => {
      const response = await server.api(resource);
      assert.equal(response.status, 200);
      return response.json();
    }));
    assert.ok(speechBefore.registeredInputs.some(input => input.id === 'deepseek'));
    assert.ok(modelsBefore.models.some(model => model.provider === 'deepseek'));
    const workspace = await server.createWorkspace();
    const id = crypto.randomUUID();
    const created = await server.api(workspace.resource + '/conversations', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, name: '模型刷新' }),
    });
    assert.equal(created.status, 201, await created.text());
    page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
    page.setDefaultTimeout(10_000);
    await page.context().addCookies([{ name: 'research-locale', value: 'zh-CN', url: server.origin }]);
    const speechUrl = server.origin + '/api/speech';
    const modelsUrl = server.origin + '/api/models';
    const failed = new Set();
    page.on('requestfailed', request => failed.add(request));
    async function delayResponse(route, json) {
      await release.promise;
      await route.fulfill({ json });
    }
    let speechCalls = 0;
    await page.route(speechUrl, route => {
      if (++speechCalls === 1) return route.fulfill({ status: 503, json: { error: { message: 'Temporary speech error' } } });
      return speechCalls === 2 ? delayResponse(route, speechBefore) : route.continue();
    });
    let modelCalls = 0;
    await page.route(modelsUrl, route => ++modelCalls === 1 ? delayResponse(route, modelsBefore) : route.continue());

    const [initialSpeech, staleModels] = await Promise.all([
      page.waitForResponse(speechUrl), page.waitForRequest(modelsUrl),
      page.goto(server.origin + workspace.resource + '?conversation=' + id),
    ]);
    assert.equal(initialSpeech.status(), 503);
    await page.getByRole('button', { name: '语音输入未配置', exact: true }).waitFor();
    await page.getByRole('button', { name: '选择模型', exact: true }).click();
    const settings = page.getByRole('dialog', { name: '设置', exact: true });
    const retried = page.waitForRequest(speechUrl);
    await page.getByRole('button', { name: '模型设置', exact: true }).click();
    const staleSpeech = await retried;
    // Deliver the real pre-mutation snapshots only after the disconnect refresh has finished.
    const freshSpeech = page.waitForResponse(speechUrl);
    const freshModels = page.waitForResponse(modelsUrl);
    await settings.getByRole('region', { name: '文字', exact: true }).getByRole('button', { name: '断开', exact: true }).click();
    const [speech, models] = await Promise.all([freshSpeech, freshModels]);
    assert.equal(speech.status(), 200);
    assert.equal(models.status(), 200);
    await settings.getByRole('region', { name: '语音', exact: true }).getByText('暂无连接', { exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await settings.waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: '选择模型', exact: true }).click();
    const options = page.getByRole('group', { name: '可用模型' });
    await options.getByText('暂无可用模型', { exact: true }).waitFor();
    release.resolve();
    await page.unrouteAll({ behavior: 'wait' });
    for (const request of [staleSpeech, staleModels]) {
      assert.ok(failed.has(request), `Pre-disconnect request was not cancelled: ${request.url()}`);
    }
    assert.equal(await options.getByRole('button').count(), 0);
  } finally {
    release.resolve();
    await page?.close();
    await server.close();
  }
}

export async function checkHtmlTrustDialog(browser, server) {
  const { page, workspace } = await emptyWorkspace(browser, server, 1366);
  try {
    const directory = path.join(workspace.directory, 'web');
    await mkdir(directory);
    await writeFile(path.join(directory, 'demo.html'), '<p id="content">Static HTML</p>' +
      '<script>document.querySelector("#content").textContent = "Interactive HTML"</script>');
    await page.getByRole('button', { name: 'web', exact: true }).click();
    await page.getByRole('button', { name: 'demo.html', exact: true }).click();
    const frame = page.frameLocator('iframe.html-preview');
    const run = page.getByRole('button', { name: '运行 HTML 脚本', exact: true });
    const dialog = page.getByRole('dialog', { name: '运行 HTML 脚本？' });
    const content = frame.getByText('Static HTML', { exact: true });
    const quote = page.getByRole('button', { name: '引用选段', exact: true });
    await selectText(content);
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
    await page.getByRole('button', { name: '停止 HTML 脚本' }).click();
    await frame.getByText('Static HTML').waitFor();
  } finally {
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
    const restored = { ...snapshot, messages: [{ id: 'reply', role: 'assistant', text: 'Recovered conversation: [Notes](notes.txt)' }] };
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
    const link = page.getByRole('link', { name: 'Notes', exact: true });
    await link.waitFor();
    assert.equal(await link.getAttribute('href'), location.pathname + '?file=notes.txt');
    const opened = page.context().waitForEvent('page');
    await link.click({ button: 'middle' });
    const tab = await opened;
    await tab.waitForURL(url => url.searchParams.get('file') === 'notes.txt');
    await tab.close();
    assert.equal(new URL(page.url()).searchParams.get('file'), null);
    await link.click();
    await page.waitForURL(url => url.searchParams.get('file') === 'notes.txt');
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
    assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), '#16202a');
    const expectedSurface = await settings.locator('input[value="ink"] + span .palette-swatch i').last()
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
