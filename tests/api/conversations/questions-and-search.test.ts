import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { json } from '../../support/workbench-server.mjs';
import { createConversation } from './fixture';

test('questions wait for a clicked choice, survive reconnect and persist the answer in conversation history', async () => {
  const { server, api, snapshot, message, waitForRun, conversationEvents } = await createConversation();
  await message('[ASK]');
  await expect.poll(async () => (await snapshot()).messages.find(item => item.question)?.question?.prompt).toBe('由谁完成翻译？');
  const waiting = await snapshot();
  const question = waiting.messages.find(item => item.question)!.question!;
  expect(waiting.run?.status).toBe('running');
  const events = await conversationEvents();
  expect((await events.read()).snapshot.messages).toContainEqual(expect.objectContaining({ question }));
  events.close();
  expect((await snapshot()).messages.find(item => item.question)?.question).toEqual(question);
  expect((await api('/answers', json('POST', { id: question.id, answer: '' }))).status).toBe(400);
  expect((await api('/answers', json('POST', { id: 'stale', answer: '当前助手' }))).status).toBe(409);
  expect((await api('/answers', json('POST', { id: question.id, answer: '当前助手' }))).status).toBe(200);
  expect((await api('/answers', json('POST', { id: question.id, answer: '注册模型' }))).status).toBe(409);
  const finished = await waitForRun();
  expect(finished.messages.filter(item => item.question)).toHaveLength(1);
  expect(finished.messages.find(item => item.question)?.question?.answer).toBe('当前助手');
  expect(finished.messages.at(-1)?.text).toContain('当前助手');
  await server.restart();
  expect((await snapshot()).messages).toEqual(finished.messages);
});

test.each(['自己的回答', null])('questions accept custom text or cancellation: %s', async value => {
  const { api, snapshot, message, waitForRun } = await createConversation();
  await message('[ASK]');
  await expect.poll(async () => (await snapshot()).messages.some(item => item.question)).toBe(true);
  const question = (await snapshot()).messages.find(item => item.question)!.question!;
  expect((await api('/answers', json('POST', { id: question.id, answer: value }))).status).toBe(200);
  expect((await waitForRun(value === null ? 'cancelled' : 'completed')).messages.find(item => item.question)?.question?.answer).toBe(value);
});

test('stopping a waiting question releases the run and rejects stale replies', async () => {
  const { server, workspace, api, snapshot, message, waitForRun } = await createConversation();
  await message('[ASK]');
  await expect.poll(async () => (await snapshot()).messages.some(item => item.question)).toBe(true);
  const waiting = await snapshot();
  const question = waiting.messages.find(item => item.question)!.question!;
  expect((await api('/stop', json('POST', { id: waiting.run!.id }))).status).toBe(200);
  expect((await snapshot()).run?.status).toBe('cancelled');
  expect((await api('/answers', json('POST', { id: question.id, answer: '迟到的回答' }))).status).toBe(409);
  await message('继续');
  await waitForRun();
  const missing = workspace.resource + '/conversations/' + randomUUID();
  expect((await server.api(missing + '/answers', json('POST', { id: question.id, answer: '回答' }))).status).toBe(404);
});

test('hosted web search is attached directly on supported responses requests and workspace context exposes env and proxy settings', async () => {
  const { model, message, waitForRun } = await createConversation();
  const before = model.responsesRequests.length;
  await message('[SEARCH]', { model: 'search/test-model' });
  const finished = await waitForRun();
  expect(model.responsesRequests.slice(before)).toHaveLength(1);
  expect(model.responsesRequests.at(-1)?.tools).toContainEqual({ type: 'web_search' });
  const search = finished.messages.filter(item => item.toolName === 'web_search').at(-1)!;
  expect(search).toMatchObject({ isError: false, args: { query: 'Find the official paper' } });
  expect(search.pending).toBeFalsy();
  expect(finished.messages.at(-1)?.text).toContain('https://arxiv.org/abs/1706.03762');

  await message('[CONTEXT]');
  const contextRun = await waitForRun();
  const contextTool = contextRun.messages.filter(item => item.toolName === 'get_workspace_context').at(-1)!;
  const parsed = JSON.parse(contextTool.text);
  expect(parsed).toMatchObject({
    envDir: expect.any(String),
    stagingDir: expect.any(String),
    network: { proxy: null, noProxy: expect.any(String) },
  });
});
