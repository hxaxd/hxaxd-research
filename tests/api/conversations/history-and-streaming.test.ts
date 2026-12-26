import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from 'vitest';
import type { ConversationSnapshot } from '@/app/conversations/schema';
import { subscribe } from '../../support/server-events';
import { json } from '../../support/workbench-server.mjs';
import { createConversation } from './fixture';

test('file editing persists, duplicate sends do not repeat work, and conversation names survive reload', async () => {
  const { server, workspace, conversationId, api, snapshot, message, waitForRun } = await createConversation();
  await writeFile(path.join(workspace.directory, 'note.txt'), 'alpha');
  const id = randomUUID();
  expect((await message('[EDIT]', { id })).status).toBe(202);
  const first = await waitForRun();
  expect(await readFile(path.join(workspace.directory, 'note.txt'), 'utf8')).toBe('beta');
  expect((await message('[EDIT]', { id })).status).toBe(202);
  expect((await snapshot()).messages).toEqual(first.messages);
  expect((await message('changed', { id })).status).toBe(409);
  expect((await api('', json('PATCH', { name: '新标题' }))).status).toBe(200);
  await server.restart();
  expect(await (await server.api(workspace.resource + '/conversations')).json()).toContainEqual(expect.objectContaining({ id: conversationId, name: '新标题' }));
  expect((await snapshot()).messages).toEqual(first.messages);
  expect(first.messages.find(item => item.role === 'user')?.id).toBe(id);
  expect(await (await message('[EDIT]', { id })).json()).toEqual({ id, status: 'received' });
  expect((await message('changed', { id })).status).toBe(409);
  expect((await snapshot()).messages).toEqual(first.messages);
  const missing = '/workspaces/' + randomUUID() + '/conversations/' + conversationId;
  expect((await server.api(missing + '/messages', json('POST', { id: randomUUID(), text: 'hello', model: 'test/test-model' }))).status).toBe(404);
});

test('workspace activity streams running, waiting, answer, completion and removal without streaming text deltas', async () => {
  const { server, workspace, conversationId, api, snapshot, message, activity } = await createConversation();
  const url = server.origin + '/api' + workspace.resource + '/events';
  const events = await subscribe(url, 'conversation');
  try {
    expect(await activity()).toEqual({ state: 'idle' });
    expect(await events.read()).toMatchObject({ conversations: [{ id: conversationId, name: '讨论', activity: { state: 'idle' } }] });
    expect((await message('[ASK]')).status).toBe(202);
    expect(await events.read()).toMatchObject({ conversationId, activity: { state: 'running', detail: '', startedAt: expect.any(String) } });
    let event;
    do { event = await events.read(); } while (event.activity?.state === 'running' && event.activity.detail);
    const waiting = { state: 'waiting', detail: '由谁完成翻译？', queueCount: 0 };
    expect(event).toMatchObject({ conversationId, activity: waiting });
    expect(await activity()).toMatchObject(waiting);
    const reconnect = await subscribe(url, 'conversation');
    try { expect(await reconnect.read()).toMatchObject({ conversations: [{ id: conversationId, activity: waiting }] }); }
    finally { reconnect.close(); }
    await expect.poll(async () => (await snapshot()).messages.some(item => item.question)).toBe(true);
    const question = (await snapshot()).messages.find(item => item.question)!.question!;
    expect((await api('/answers', json('POST', { id: question.id, answer: '当前助手' }))).status).toBe(200);
    expect(await events.read()).toMatchObject({ conversationId, activity: { state: 'running' } });
    event = await events.read();
    if (event.activity?.state === 'running' && event.activity.detail === '') event = await events.read();
    expect(event).toMatchObject({ conversationId, activity: { state: 'completed', finishedAt: expect.any(String) } });
    expect(await activity()).toEqual(event.activity);
    expect((await api('', { method: 'DELETE' })).status).toBe(200);
    expect(await events.read()).toEqual({ conversationId, removed: true });
  } finally { events.close(); }
});

test('an idle conversation can be deleted and no longer appears in its workspace', async () => {
  const { server, workspace, conversationId, api } = await createConversation();
  const deleted = await api('', { method: 'DELETE' });
  expect(deleted.status).toBe(200);
  expect(await deleted.json()).toEqual({ id: conversationId });
  expect(await (await server.api(workspace.resource + '/conversations')).json()).toEqual([]);
  const missing = await api('', { method: 'DELETE' });
  expect(missing.status).toBe(404);
  expect(await missing.json()).toMatchObject({ error: { code: 'not_found' } });
  expect((await api()).status).toBe(404);
});

test('deleting a running conversation cancels its pending question and discards queued work', async () => {
  const { model, api, snapshot, message } = await createConversation();
  await message('[ASK]');
  await expect.poll(async () => (await snapshot()).messages.some(item => item.question)).toBe(true);
  const queued = await message('Must not run after deletion', { queueIfBusy: true });
  expect(await queued.json()).toMatchObject({ status: 'queued' });
  const busy = await api('/compact', json('POST', { model: 'test/test-model' }));
  expect(busy.status).toBe(409);
  expect(await busy.json()).toMatchObject({ error: { code: 'busy' } });
  expect((await api('', { method: 'DELETE', signal: AbortSignal.timeout(5000) })).status).toBe(200);
  expect((await api()).status).toBe(404);
  expect(model.userPrompts).not.toContain('Must not run after deletion');
});

test('manual compaction streams activity, uses the supplied instructions and persists the summary and context usage', async () => {
  const { server, model, api, snapshot, message, waitForRun, conversationEvents, activity } = await createConversation();
  const compact = (instructions?: string) => api('/compact', json('POST', { model: 'test/test-model', instructions }));
  expect((await snapshot()).contextUsage).toBeNull();
  const empty = await compact();
  expect(empty.status).toBe(400);
  expect(await empty.json()).toMatchObject({ error: { code: 'nothing_to_compact' } });
  for (const label of ['Control', 'Treatment', 'Verification']) {
    expect((await message(`${label} trial. ` + 'Observed and recorded a stable measurement. '.repeat(1100))).status).toBe(202);
    await waitForRun();
  }
  const estimate = { tokens: 1260, contextWindow: 32000, percent: 1260 / 32000 * 100 };
  expect((await snapshot()).contextUsage).toEqual(estimate);
  const events = await conversationEvents();
  try {
    await events.read();
    const pending = compact('Preserve the trial results [HOLD-COMPACTION]');
    const ready = await Promise.race([
      events.read().then(event => ({ event })),
      pending.then(async response => ({ outcome: `${response.status}: ${await response.clone().text()}` })),
    ]);
    expect(ready).toMatchObject({ event: { snapshot: { compacting: true } } });
    await expect.poll(() => model.compactionPrompts.some(prompt => prompt.includes('Additional focus: Preserve the trial results'))).toBe(true);
    expect(await activity()).toEqual({ state: 'compacting', startedAt: expect.any(String) });
    expect((await compact()).status).toBe(409);
    model.releaseCompaction();
    const response = await pending;
    expect(response.status, await response.clone().text()).toBe(200);
    const result = await response.json();
    expect(result).toEqual({ summary: expect.stringContaining('Earlier findings'), tokensBefore: expect.any(Number), firstKeptEntryId: expect.any(String) });
    let event;
    do { event = await events.read(); } while (event.snapshot.compacting);
    expect(event.snapshot.messages).toContainEqual(expect.objectContaining({ role: 'compaction', text: result.summary, tokensBefore: result.tokensBefore }));
    expect(event.snapshot.contextUsage).toEqual({ tokens: null, contextWindow: 32000, percent: null });
  } finally { events.close(); model.releaseCompaction(); }
  await server.restart();
  expect((await snapshot()).messages.at(-1)).toMatchObject({ role: 'compaction', text: expect.stringContaining('Earlier findings') });
  expect((await snapshot()).contextUsage).toEqual({ tokens: null, contextWindow: 32000, percent: null });
  await message('Continue after compaction');
  expect((await waitForRun()).contextUsage).toEqual(estimate);
});

test('stream updates preserve prior messages and reconnect with a complete snapshot', async () => {
  const { message, waitForRun, conversationEvents } = await createConversation();
  const history = 'historical context '.repeat(1024);
  await message(history);
  await waitForRun();
  const events = await conversationEvents();
  try {
    const initial = await events.read();
    expect(initial.type).toBe('snapshot');
    let current = initial.snapshot as ConversationSnapshot;
    const historyLength = current.messages.length;
    expect(current.messages[0].text).toBe(history.trimEnd());
    await message('Another question');
    const final = await waitForRun();
    do {
      const delta = await events.read();
      expect(delta.type).toBe('update');
      expect(delta.from).toBe(current.revision);
      expect(delta.keep).toBeGreaterThanOrEqual(historyLength);
      expect(JSON.stringify(delta)).not.toContain(history.trimEnd());
      current = { ...delta.snapshot, messages: [...current.messages.slice(0, delta.keep), ...delta.snapshot.messages] };
    } while (current.run?.status !== 'completed' || current.messages.length !== final.messages.length);
    expect(current.messages).toEqual(final.messages);
    const reconnect = await conversationEvents();
    try {
      expect(await reconnect.read()).toMatchObject({ type: 'snapshot', snapshot: { messages: final.messages } });
    } finally { reconnect.close(); }
  } finally { events.close(); }
});

test('live tool results retain their arguments while the model continues replying', async () => {
  const { workspace, message, conversationEvents } = await createConversation();
  await writeFile(path.join(workspace.directory, 'note.txt'), 'alpha');
  const events = await conversationEvents();
  try {
    let current: ConversationSnapshot = (await events.read()).snapshot;
    expect((await message('[EDIT] [HOLD]')).status).toBe(202);
    while (!current.messages.some(item => item.role === 'assistant' && item.text === '回答中')) {
      const { keep, snapshot } = await events.read();
      current = { ...snapshot, messages: [...current.messages.slice(0, keep), ...snapshot.messages] };
    }
    expect(current.run?.status).toBe('running');
    expect(current.messages).toContainEqual(expect.objectContaining({
      role: 'tool', toolName: 'edit', isError: false,
      args: { path: 'note.txt', oldText: 'alpha', newText: 'beta' },
    }));
  } finally { events.close(); }
});
