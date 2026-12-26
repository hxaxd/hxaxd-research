import { randomUUID } from 'node:crypto';
import { unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from 'vitest';
import { json } from '../../support/workbench-server.mjs';
import { createConversation } from './fixture';

test('disconnecting the event stream keeps generation alive; competing sends fail and stop actually cancels', async () => {
  const { api, snapshot, message, waitForRun, conversationEvents, activity } = await createConversation();
  const response = await message('[SLOW]');
  expect(response.status).toBe(202);
  const run = await response.json();
  expect(run).toMatchObject({ status: 'accepted', finishedAt: null });
  const events = await conversationEvents();
  const event = await events.read();
  expect(await activity()).toMatchObject({ state: 'running', startedAt: run.startedAt });
  expect(event.type).toBe('snapshot');
  expect(event.snapshot.run.id).toBe(run.id);
  events.close();
  await expect.poll(async () => (await snapshot()).run?.status).toBe('running');
  expect((await message('competing')).status).toBe(409);
  expect((await api('/stop', json('POST', { id: run.id }))).status).toBe(200);
  expect((await snapshot()).run?.status).toBe('cancelled');
  expect((await message('继续讨论')).status).toBe(202);
  expect((await waitForRun()).messages.at(-1)?.text).toBe('测试回答');
});

test('an accepted message can be retried after its reference is removed', async () => {
  const { workspace, snapshot, message, waitForRun } = await createConversation();
  const file = path.join(workspace.directory, 'note.md');
  await writeFile(file, '# Reading notes');
  const extra = { id: randomUUID(), reading: { path: 'note.md' } };
  expect((await message('Summarize the note', extra)).status).toBe(202);
  const first = await waitForRun();
  await unlink(file);

  const retry = await message('Summarize the note', extra);
  expect(retry.status).toBe(202);
  expect(await retry.json()).toEqual(first.run);
  expect((await snapshot()).messages).toEqual(first.messages);
  expect((await message('Another question', extra)).status).toBe(409);
  expect((await message('New request', { reading: extra.reading })).status).toBe(404);
});

test('queued messages wait for the current run, execute in order, and can be removed before sending', async () => {
  const { model, api, snapshot, message } = await createConversation();
  await message('[ASK]');
  await expect.poll(async () => (await snapshot()).messages.find(item => item.question)?.question).toBeDefined();
  const pendingQuestion = (await snapshot()).messages.find(item => item.question)!.question!;
  const id = randomUUID();
  const extra = { id, queueIfBusy: true };
  const first = { id, text: 'First queued message', status: 'queued' };
  expect(await (await message(first.text, extra)).json()).toEqual(first);
  expect(await (await message(first.text, extra)).json()).toEqual(first);
  expect((await message('Different content', extra)).status).toBe(409);
  const removed = await (await message('Remove this', { queueIfBusy: true })).json();
  const last = await (await message('Last queued message', { queueIfBusy: true })).json();
  expect((await snapshot()).queue.map(item => item.id)).toEqual([id, removed.id, last.id]);
  expect(await (await api(`/queue?id=${removed.id}`, { method: 'DELETE' })).json()).toEqual({ removed: true });
  expect(model.userPrompts).toEqual(['[ASK]']);
  await api('/answers', json('POST', { id: pendingQuestion.id, answer: '当前助手' }));
  await expect.poll(async () => (await snapshot()).run).toMatchObject({ id: last.id, status: 'completed' });
  const result = await snapshot();
  expect(result.queue).toEqual([]);
  expect(result.messages.filter(item => item.role === 'user').map(item => item.text))
    .toEqual(['[ASK]', first.text, last.text]);
  expect(await (await message(first.text, extra)).json()).toMatchObject({ id, status: 'completed' });
  expect((await snapshot()).messages).toEqual(result.messages);
});

test('restart keeps queued input and continues an unanswered question as a normal message', async () => {
  const { server, workspace, model, api, snapshot, message, activity } = await createConversation();
  await message('[ASK]');
  await expect.poll(activity).toMatchObject({ state: 'waiting' });
  await writeFile(path.join(workspace.directory, 'data.csv'), '0007');
  const input = { queueIfBusy: true, id: randomUUID(), quotes: [{ path: 'data.csv', text: '0007' }] };
  const queued = await (await message('保留编号', input)).json();
  const removed = await (await message('这条已删除', { queueIfBusy: true })).json();
  await api(`/queue?id=${removed.id}`, { method: 'DELETE' });
  await server.restart();

  const restored = await snapshot();
  expect(restored.run).toBeNull();
  expect(restored.messages.at(-1)).toMatchObject({ role: 'assistant', text: '由谁完成翻译？' });
  expect(restored.queue).toEqual([queued]);
  expect(await (await message('保留编号', input)).json()).toEqual(queued);
  expect((await message('修改内容', input)).status).toBe(409);
  expect(model.userPrompts).toEqual(['[ASK]']);
  expect((await message('注册模型', { queueIfBusy: true })).status).toBe(202);
  await expect.poll(async () => (await snapshot()).run).toMatchObject({ id: queued.id, status: 'completed' });
  expect(model.userPrompts).toEqual(['[ASK]', '注册模型', '保留编号']);
  expect(model.userTurns.at(-1)).toContain('0007');
  await server.restart();
  expect((await snapshot()).queue).toEqual([]);
}, 50_000);

test('stopping the current run pauses queued messages until they are resumed', async () => {
  const { server, workspace, model, api, snapshot, message } = await createConversation();
  const run = await (await message('[SLOW]')).json();
  await expect.poll(async () => (await snapshot()).run?.status).toBe('running');
  await writeFile(path.join(workspace.directory, 'queued.md'), '# Queued notes');
  const queued = await (await message('Read the queued note', { queueIfBusy: true, reading: { path: 'queued.md' } })).json();
  expect(await (await api('/stop', json('POST', { id: run.id }))).json())
    .toMatchObject({ id: run.id, status: 'cancelled' });
  expect((await snapshot()).queue).toEqual([queued]);
  expect(model.userPrompts).not.toContain('Read the queued note');
  await server.restart();
  expect(await (await api('/queue', { method: 'POST' })).json()).toMatchObject({ id: queued.id });
  await expect.poll(async () => (await snapshot()).run).toMatchObject({ id: queued.id, status: 'completed' });
  expect(model.userTurns.at(-1)).toContain('queued.md');
}, 40_000);

test('stopping an idle conversation is harmless and a missing conversation returns not found', async () => {
  const { server, workspace, api, snapshot, message, waitForRun } = await createConversation();
  const response = await api('/stop', json('POST', { id: randomUUID() }));
  expect(response.status).toBe(200);
  expect(await snapshot()).toMatchObject({ run: null, messages: [] });
  const missing = workspace.resource + '/conversations/' + randomUUID();
  expect((await server.api(missing)).status).toBe(404);
  expect((await message('开始讨论')).status).toBe(202);
  expect((await waitForRun()).messages.at(-1)?.text).toBe('测试回答');
});

test('stopping an unconfirmed send rejects late delivery and removes an already queued copy', async () => {
  const { api, snapshot, message } = await createConversation();
  const id = randomUUID();
  expect((await api('/stop', json('POST', { id, pending: true }))).status).toBe(200);
  expect((await message('Stopped before delivery', { id, queueIfBusy: true })).status).toBe(409);
  expect((await snapshot()).messages).toEqual([]);

  const run = await (await message('[SLOW]')).json();
  const queued = { id: randomUUID(), queueIfBusy: true };
  expect(await (await message('Stopped after delivery', queued)).json()).toMatchObject({ status: 'queued' });
  expect((await api('/stop', json('POST', { id: queued.id, pending: true }))).status).toBe(200);
  expect((await snapshot()).queue).toEqual([]);
  expect((await snapshot()).run?.id).toBe(run.id);
  expect((await message('Stopped after delivery', queued)).status).toBe(409);
});

test('unknown models fail explicitly and unreadable references do not save a question', async () => {
  const { server, workspace, conversationId, snapshot, message, waitForRun } = await createConversation();
  await message('hello', { model: 'test/missing' });
  expect((await waitForRun('failed')).error).toContain('模型不可用');
  expect((await snapshot()).messages).toEqual([]);
  const missing = await message('解释', { reading: { path: 'missing.md' } });
  expect(missing.status).toBe(404);
  expect(await missing.json()).toMatchObject({ error: { code: 'reading_missing' } });
  expect((await message('解释', { reading: { path: '' } })).status).toBe(400);
  const quote = await message('解释', { quotes: [{ path: 'missing.md', text: '引用' }] });
  expect(quote.status).toBe(404);
  expect(await quote.json()).toMatchObject({ error: { code: 'quote_missing', message: expect.stringContaining('missing.md') } });
  expect((await snapshot()).messages).toEqual([]);
  expect((await server.api(workspace.resource + '/conversations', json('POST', { id: conversationId, name: '重复' }))).status).toBe(409);
});

test('a rejected model request is reported as a failure', async () => {
  const { message, waitForRun, activity } = await createConversation();
  await message('[FAIL]');
  const failed = await waitForRun('failed');
  expect(failed.error).toContain('Test authentication failure');
  expect(await activity()).toEqual({ state: 'failed', finishedAt: failed.run?.finishedAt });
});
