import assert from 'node:assert/strict';

import { checkCompactionPill } from './composer-ergonomics.mjs';
import { json } from './helpers.mjs';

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
    await draft.fill('/办公');
    const office = page.getByRole('option', { name: '/skill:document-workbench', exact: true });
    await office.waitFor();
    await draft.fill('/PPT');
    await office.click();
    assert.equal(await draft.inputValue(), '/skill:document-workbench ');
    const shortcuts = {
      research: ['/轻量评审', '/查新', '/形态审查', '/参考文献数量', '/代码核查', '/复审', '/文献筛选'],
      'exploration-and-optimization': ['/小实验', '/假设图', '/迭代优化'],
      'paper-discovery': ['/找论文', '/论文查询', '/论文检索', '/引文管理'],
    };
    for (const [skill, queries] of Object.entries(shortcuts)) {
      const command = `/skill:${skill}`;
      for (const query of queries) {
        await draft.fill(query);
        await page.getByRole('option', { name: command, exact: true }).click();
        assert.equal(await draft.inputValue(), `${command} `);
      }
    }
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

export async function checkConversationComposer(browser, server, model) {
  const workspace = await server.createWorkspace();
  const conversations = workspace.resource + '/conversations';
  const create = async name => {
    const id = crypto.randomUUID();
    const response = await server.api(conversations, json('POST', { id, name }));
    assert.equal(response.status, 201, await response.text());
    return id;
  };
  const fallback = await create('保留对话');
  const active = await create('附件与压缩');
  for (const label of ['Control', 'Treatment', 'Verification']) {
    const response = await server.api(`${conversations}/${active}/messages`, json('POST', {
      id: crypto.randomUUID(), model: 'test/test-model', text: `${label}. ` + 'Observed and recorded a stable measurement. '.repeat(1100),
    }));
    assert.equal(response.status, 202, await response.clone().text());
    const run = await response.json();
    const end = Date.now() + 10_000;
    while (true) {
      const snapshot = await (await server.api(`${conversations}/${active}`)).json();
      if (snapshot.run?.id === run.id && snapshot.run.status === 'completed') break;
      assert.ok(Date.now() < end, JSON.stringify(snapshot.run));
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1366, height: 850 } });
  page.setDefaultTimeout(10_000);
  try {
    await page.goto(server.origin + workspace.resource + '?conversation=' + active);
    const composer = page.locator('.composer');
    const draft = composer.locator('textarea');
    const actions = composer.getByRole('button', { name: '添加与操作' });
    const menu = page.getByRole('dialog', { name: '添加与操作' });
    await actions.click();
    await menu.getByText(/\d+%/).waitFor();
    await menu.getByText(/1,260 \/ 32,000/).waitFor();
    await page.keyboard.press('Escape');
    await draft.fill('/');
    const commands = page.getByRole('listbox', { name: '斜杠命令' });
    await commands.getByRole('option', { name: /\/compact/ }).waitFor();
    await commands.getByRole('option', { name: /\/skill:skill-installer/ }).waitFor();
    await draft.press('ArrowDown');
    await commands.getByRole('option', { name: /\/compact/, selected: true }).waitFor();
    await draft.press('Tab');
    assert.equal(await draft.inputValue(), '/compact ');
    await draft.fill('/compact 保留实验结论 [HOLD-COMPACTION]');
    const compacted = page.waitForResponse(response => response.url().endsWith('/compact') && response.request().method() === 'POST');
    await draft.press('Enter');
    const compacting = composer.locator('.context-usage[data-compacting=true]').getByText('压缩中');
    await compacting.waitFor();
    const deadline = Date.now() + 5000;
    while (!model.compactionPrompts.at(-1)?.includes('[HOLD-COMPACTION]')) {
      assert.ok(Date.now() < deadline, 'The model did not receive the compaction request');
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    model.releaseCompaction();
    assert.equal((await compacted).status(), 200);
    await compacting.waitFor({ state: 'hidden' });
    await checkCompactionPill(page);
    await actions.click();
    await menu.locator('.context-percent').getByText('—', { exact: true }).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await draft.inputValue(), '');
    assert.ok(model.compactionPrompts.at(-1).includes('保留实验结论'));

    await actions.click();
    const chooser = page.waitForEvent('filechooser');
    await menu.getByRole('button', { name: '上传文件或图片' }).click();
    await (await chooser).setFiles({ name: 'figure.gif', mimeType: 'image/gif',
      buffer: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') });
    await composer.getByRole('img', { name: 'figure.gif', exact: true }).waitFor();
    const pasteImage = await page.evaluateHandle(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), char => char.charCodeAt(0))], 'clipboard.gif', { type: 'image/gif' }));
      return transfer;
    });
    assert.equal(await draft.evaluate((el, clipboardData) => el.dispatchEvent(new ClipboardEvent('paste', {
      clipboardData, bubbles: true, cancelable: true,
    })), pasteImage), false);
    await composer.getByRole('img', { name: 'clipboard.gif', exact: true }).waitFor();
    assert.equal(await draft.inputValue(), '');
    const dataTransfer = await page.evaluateHandle(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(['A dragged source document.'], 'trial.txt', { type: 'text/plain' }));
      return transfer;
    });
    for (const type of ['dragover', 'drop']) {
      const prevented = await page.evaluate(({ type, dataTransfer }) => !document.body.dispatchEvent(
        new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }),
      ), { type, dataTransfer });
      assert.equal(prevented, true, 'File drop must not navigate outside the conversation');
    }
    await draft.dispatchEvent('dragenter', { dataTransfer });
    await page.getByText('松手添加附件').waitFor();
    await draft.dispatchEvent('drop', { dataTransfer, cancelable: true });
    await page.getByText('松手添加附件').waitFor({ state: 'hidden' });
    const file = composer.getByRole('button', { name: 'trial.txt', exact: true });
    await file.click();
    await page.locator('.reader-panel').getByText('A dragged source document.').waitFor();
    const submitted = page.waitForResponse(response => response.url().endsWith('/messages') && response.request().method() === 'POST');
    await composer.getByRole('button', { name: '发送消息' }).click();
    assert.equal((await submitted).status(), 202);
    const message = page.locator('.chat-message.user').filter({ hasText: '解释附带的文件' });
    await message.getByRole('button', { name: 'trial.txt', exact: true }).click();
    await page.locator('.chat-message.assistant').nth(3).getByText('测试回答', { exact: true }).waitFor();
    assert.ok(model.userTurns.at(-1).includes('["inbox/trial.txt"]'));
    assert.equal(new URL(page.url()).searchParams.get('file'), 'inbox/trial.txt');

    await draft.fill('Draft to discard');
    const deleteNamed = async (name, expectedId) => {
      await page.locator('.conversation-name button').click();
      const menu = page.locator('.entity-switcher-menu');
      await menu.getByRole('button', { name: `删除对话 ${name}` }).click();
      assert.equal(new URL(page.url()).searchParams.get('conversation'), name === '附件与压缩' ? active : fallback);
      const confirmation = menu.getByRole('group', { name: `删除对话 ${name}` });
      const deleted = page.waitForResponse(response => response.request().method() === 'DELETE' && response.url().includes(conversations));
      await confirmation.locator('button').last().click();
      assert.equal((await deleted).status(), 200);
      await page.waitForFunction(id => new URL(location.href).searchParams.get('conversation') === id, expectedId);
    };
    await deleteNamed('附件与压缩', fallback);
    await draft.waitFor();
    assert.equal(await draft.inputValue(), '');
    await deleteNamed('保留对话', null);
    await draft.waitFor({ state: 'hidden' });
  } finally { model.releaseCompaction(); await page.close(); }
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
