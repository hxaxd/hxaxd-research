import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

import { json } from './helpers.mjs';

export async function checkTaskWorkbench(browser, server) {
  const workspace = await server.createWorkspace();
  const base = workspace.resource + '/conversations';
  const ids = {};
  for (const [key, name] of Object.entries({ current: '当前工作', background: '后台工作', idle: '空闲工作' })) {
    const id = ids[key] = crypto.randomUUID();
    const response = await server.api(base, json('POST', { id, name }));
    assert.equal(response.status, 201);
  }
  const start = async (id, text) => {
    const response = await server.api(`${base}/${id}/messages`, json('POST', { id: crypto.randomUUID(), text, model: 'test/test-model' }));
    assert.equal(response.status, 202, await response.clone().text());
  };
  await writeFile(path.join(workspace.directory, 'notes.txt'), 'Reader stays open');
  await writeFile(path.join(workspace.directory, 'note.txt'), 'alpha');
  const page = await browser.newPage({ locale: 'zh-CN', reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(15_000);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  let workspaceStreams = 0;
  page.on('request', request => { if (request.url().endsWith('/files/events')) workspaceStreams++; });
  try {
    await page.goto(`${server.origin}${workspace.resource}?conversation=${ids.current}&file=notes.txt`);
    const reader = page.locator('.reader-panel');
    await reader.getByText('Reader stays open', { exact: true }).waitFor();
    const taskToggle = page.getByRole('button', { name: '任务', exact: true });
    await taskToggle.click();
    const list = page.locator('.task-list-view');
    await list.getByRole('heading', { name: '全部任务' }).waitFor();
    for (const name of ['当前工作', '后台工作', '空闲工作']) await list.getByText(name, { exact: true }).waitFor();
    assert.equal(await reader.getByText('Reader stays open', { exact: true }).isVisible(), true);
    assert.equal(await page.locator('.composer').isVisible(), false);
    await list.getByRole('button', { name: '新建任务' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox').fill('并行任务');
    await dialog.getByRole('button', { name: '保存' }).click();
    await list.waitFor({ state: 'hidden' });
    await page.locator('.conversation-name').getByText('并行任务').waitFor();
    await taskToggle.click();
    const row = name => list.locator('.task-list-row').filter({ has: page.getByText(name, { exact: true }) });
    await row('并行任务').hover();
    await row('并行任务').getByRole('button', { name: '重命名 并行任务' }).click();
    await dialog.getByRole('textbox').fill('待删除任务');
    await dialog.getByRole('button', { name: '保存' }).click();
    await row('待删除任务').hover();
    await row('待删除任务').getByRole('button', { name: '删除对话 待删除任务' }).click();
    await dialog.getByRole('button', { name: '确认删除' }).click();
    await row('待删除任务').waitFor({ state: 'hidden' });
    await row('当前工作').locator('.task-row-open').click();
    await list.waitFor({ state: 'hidden' });

    await start(ids.background, '[SLOW]');
    const pill = state => page.locator(`.task-active-pill:has([data-status="${state}"])`).filter({ hasText: '后台工作' });
    await pill('running').waitFor();
    await taskToggle.locator('[data-status="running"]').waitFor();
    await page.getByRole('button', { name: '收起对话栏' }).click();
    const expand = page.getByRole('button', { name: '展开对话栏' });
    await expand.locator('[data-status="running"]').waitFor();
    await expand.click();
    await taskToggle.click();
    await list.getByRole('heading', { name: '进行中与待处理' }).waitFor();
    const stopped = page.waitForResponse(response => response.url().endsWith(`${ids.background}/stop`) && response.ok());
    await row('后台工作').getByRole('button', { name: '停止', exact: true }).click();
    assert.equal((await (await stopped).json()).status, 'cancelled');
    await list.getByRole('button', { name: '返回工作流' }).click();
    await pill('running').waitFor({ state: 'hidden' });

    // Complete a held question while the task is still in the background.
    await start(ids.background, '[ASK]');
    await pill('waiting').getByText('待确认').waitFor();
    const live = await (await server.api(`${base}/${ids.background}`)).json();
    const question = live.messages.findLast(message => message.question)?.question;
    assert.ok(question?.id);
    const answered = await server.api(`${base}/${ids.background}/answers`, json('POST', { id: question.id, answer: '当前助手' }));
    assert.equal(answered.status, 200);
    await pill('unread').getByText('已完成').waitFor();
    await page.getByRole('button', { name: '收起对话栏' }).click();
    await expand.locator('[data-status="unread"]').waitFor();
    await expand.click();
    await pill('unread').click();
    await page.locator('.conversation-name').getByText('后台工作', { exact: true }).waitFor();
    await taskToggle.locator('[data-status="unread"]').waitFor({ state: 'hidden' });

    const send = async text => {
      await page.locator('.composer textarea').fill(text);
      await page.getByRole('button', { name: '发送消息', exact: true }).click();
    };
    await send('验证消息操作');
    const reply = page.locator('.chat-message.assistant').filter({ hasText: '测试回答' });
    const actions = reply.locator('.message-actions');
    await page.mouse.move(5, 5);
    await actions.waitFor();
    assert.equal(await actions.evaluate(el => getComputedStyle(el).opacity), '0');
    await reply.hover();
    assert.equal(await actions.evaluate(el => getComputedStyle(el).opacity), '1');
    await actions.getByRole('button', { name: '复制', exact: true }).click();
    await actions.getByRole('button', { name: '已复制' }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '测试回答');
    await actions.getByRole('button', { name: '引用此回复' }).click();
    await page.locator('.references-trigger').waitFor();
    await page.getByRole('button', { name: '添加与操作' }).click();
    await page.locator('.composer-actions-menu .context-ring').waitFor();
    await page.keyboard.press('Escape');
    const aligned = await page.locator('.chat-message.user').last().evaluate(el => {
      const list = el.parentElement.getBoundingClientRect();
      const card = el.getBoundingClientRect();
      return Math.abs(card.left - list.left) < 1 && Math.abs(card.width - list.width) < 1;
    });
    assert.ok(aligned, 'Prompt fills the left-aligned workflow axis');

    await send('[EDIT] [HOLD]');
    const progress = page.locator('button.task-progress-bar');
    await progress.getByText('1 步').waitFor();
    await progress.click();
    const steps = page.locator('#task-progress-steps');
    await steps.getByText(/note\.txt/).waitFor();
    assert.equal(await steps.locator('[data-tool-status="done"]').count(), 1);
    const artifact = page.locator('.artifact-card').filter({ hasText: 'note.txt' });
    await artifact.locator('.artifact-open').click();
    await reader.getByText('beta', { exact: true }).waitFor();
    await artifact.getByRole('button', { name: '在右侧并排打开' }).click();
    await reader.locator('[data-group="secondary"]').getByText('beta', { exact: true }).waitFor();
    await page.getByRole('button', { name: '停止回答' }).click();
    await progress.waitFor({ state: 'hidden' });
    assert.equal(workspaceStreams, 1, 'Task updates share the workspace SSE connection');
  } finally { await page.close(); }
}

export async function checkTouchTaskList(browser, url) {
  const page = await browser.newPage({ hasTouch: true, locale: 'zh-CN', viewport: { width: 390, height: 760 } });
  try {
    await page.goto(url);
    const toggle = page.locator('.mobile-header .task-list-toggle');
    await toggle.waitFor();
    const size = await toggle.boundingBox();
    assert.ok(size.width >= 44 && size.height >= 44, JSON.stringify(size));
    await toggle.tap();
    await page.locator('.task-row-open').first().tap();
    await page.locator('.composer textarea').waitFor();
  } finally { await page.close(); }
}
