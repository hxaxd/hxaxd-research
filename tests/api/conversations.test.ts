import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, symlink, unlink, utimes, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import type { Conversation, ConversationSnapshot, SendMessage } from '@/app/conversations/schema';
import type { TextQuote } from '@/app/files/schema';
import type { SkillsSettingsData } from '@/app/skills/schema';
import { startModelServer } from '../support/model-server';
import { json, startWorkbenchServer } from '../support/workbench-server.mjs';
import { subscribe } from '../support/server-events';

let server: Awaited<ReturnType<typeof startWorkbenchServer>>;
let model: Awaited<ReturnType<typeof startModelServer>>;
let workspace: Awaited<ReturnType<typeof server.createWorkspace>>;
let conversationId: string;
let resource: string;

function api(suffix = '', init?: RequestInit) { return server.api(resource + suffix, init); }
async function snapshot(): Promise<ConversationSnapshot> {
  const response = await api();
  expect(response.status).toBe(200);
  return response.json();
}
async function waitForRun(status: 'completed' | 'cancelled' | 'failed' = 'completed') {
  await expect.poll(async () => (await snapshot()).run?.status).toBe(status);
  return snapshot();
}
function message(text: string, extra: Partial<SendMessage> = {}) {
  return api('/messages', json('POST', { id: randomUUID(), text, model: 'test/test-model', reading: null, ...extra }));
}
function conversationEvents() { return subscribe(server.origin + '/api' + resource + '/events'); }
async function activity() {
  const response = await server.api(workspace.resource + '/conversations');
  expect(response.status).toBe(200);
  return ((await response.json()) as Conversation[]).find(item => item.id === conversationId)?.activity;
}

beforeAll(async () => {
  server = await startWorkbenchServer();
  model = await startModelServer();
  await writeFile(path.join(server.dataDir, 'pi/models.json'), JSON.stringify({ providers: {
    test: { ...model.config.providers.test, models: [
      ...model.config.providers.test.models,
      { id: 'gpt-6-luna', name: '推理模型', reasoning: true, input: ['text'], contextWindow: 32000, maxTokens: 4096 },
    ] },
    search: { ...model.config.providers.test, api: 'openai-responses' },
  } }));
}, 35_000);
beforeEach(async () => {
  workspace = await server.createWorkspace();
  conversationId = randomUUID();
  resource = workspace.resource + '/conversations/' + conversationId;
  const response = await server.api(workspace.resource + '/conversations', json('POST', { id: conversationId, name: '讨论' }));
  expect(response.status).toBe(201);
  model.userPrompts.length = 0;
  model.subagentRequests.length = 0;
  model.compactionPrompts.length = 0;
  model.imageUrls.length = 0;
});
afterEach(async () => {
  model.releaseCompaction();
  const response = await api();
  if (response.status === 404) return;
  expect(response.status).toBe(200);
  const { run } = await response.json() as ConversationSnapshot;
  if (run?.status === 'running') await api('/stop', json('POST', { id: run.id }));
});
afterAll(async () => { await server?.close(); await model?.close(); });

test('file editing persists, duplicate sends do not repeat work, and conversation names survive reload', async () => {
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

test('file attachments are validated, deduplicated and persisted with multi-format images', async () => {
  await writeFile(path.join(workspace.directory, 'notes.txt'), 'experiment');
  const missing = await message('Check files', { attachments: ['missing.txt'] });
  expect(missing.status).toBe(404);
  expect(await missing.json()).toMatchObject({ error: { code: 'attachment_missing' } });
  const data = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  expect((await message('No image source', { clips: [{ data }] })).status).toBe(400);
  expect((await message('Too many paths', { attachments: Array(9).fill('notes.txt') })).status).toBe(400);
  expect((await message('Check files', { attachments: ['notes.txt', 'notes.txt'], clips: [
    { name: 'pasted.gif', mimeType: 'image/gif', data },
    { name: 'selection.webp', mimeType: 'image/webp', data: 'UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA' },
  ] })).status).toBe(202);
  const saved = (await waitForRun()).messages.find(item => item.role === 'user')!;
  expect(saved.attachments).toEqual(['notes.txt']);
  expect(model.userTurns.at(-1)).toContain('["notes.txt"]');
  expect(model.userTurns.at(-1)).toContain('"kind":"attached-image"');
  expect(model.imageUrls.slice(-2)).toEqual([expect.stringMatching(/^data:image\/gif;/), expect.stringMatching(/^data:image\/webp;/)]);
  expect(saved.images).toHaveLength(2);
  for (const [index, mime] of ['image/gif', 'image/webp'].entries()) {
    const image = await fetch(server.origin + saved.images![index].url);
    expect(image.status).toBe(200);
    expect(image.headers.get('content-type')).toBe(mime);
  }
});

test('stream updates preserve prior messages and reconnect with a complete snapshot', async () => {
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

const readSubagentTools = ['get_workspace_context', 'read', 'read_pdf_pages'];

async function savedMessages() {
  const history = await readFile(path.join(workspace.directory, '.pi', 'sessions', `${conversationId}.jsonl`), 'utf8');
  return history.trimEnd().split('\n').map(line => JSON.parse(line)).filter(entry => entry.type === 'message')
    .map(({ message }) => message as { role: string; toolName?: string; details?: { tasks?: unknown[] } });
}

test('a single default-read subagent inherits active resources but not the parent conversation', async () => {
  const agentsFile = path.join(workspace.directory, 'AGENTS.md');
  await writeFile(path.join(workspace.directory, 'evidence.txt'), 'Verified source text');
  await writeFile(agentsFile, 'Measure in SI units');
  expect((await server.api('/settings/assistant-prompt', json('PUT', { prompt: 'Global subagent directive' }))).status).toBe(200);
  const skillDir = path.join(workspace.directory, '.pi', 'skills', 'delegated-notes');
  await mkdir(skillDir, { recursive: true });
  await writeFile(path.join(skillDir, 'SKILL.md'), '---\nname: delegated-notes\ndescription: Record findings\n---\n');
  const events = await conversationEvents();
  try {
    await events.read();
    await message('Parent-only discussion');
    await waitForRun();
    expect((await message('[SUBAGENT:SINGLE]', { model: 'test/gpt-6-luna', thinkingLevel: 'high' })).status).toBe(202);
    const finished = await waitForRun();
    expect(finished.messages.at(-1)?.text).toContain('Verified source text');
    expect(finished.messages.find(item => item.toolName === 'subagent')?.branches)
      .toEqual([{ label: '任务 1', status: 'done' }]);
    const stored = await savedMessages();
    expect(stored.filter(item => item.role === 'user')).toHaveLength(2);
    const tools = stored.filter(item => item.role === 'toolResult');
    expect(tools).toEqual([expect.objectContaining({ toolName: 'subagent', details: { tasks: [expect.objectContaining({
      mode: 'read', status: 'completed', output: expect.stringContaining('Verified source text'),
    })] } })]);
    for (const name of ['subagent', 'ask_user', 'open_document']) expect(finished.messages.at(-1)?.text).toContain(`Tool ${name} not found`);
    expect(model.subagentRequests.length).toBeGreaterThan(0);
    for (const request of model.subagentRequests) {
      expect(request).toMatchObject({ model: 'gpt-6-luna', reasoning: 'high', auth: 'Bearer test-only-key', tools: readSubagentTools, users: ['[CHILD:READ]'] });
      expect(request.system).toContain('<name>delegated-notes</name>');
      expect(request.system).toContain('Global subagent directive');
      expect(request.system).toContain(`<project_instructions path="${agentsFile}">\nMeasure in SI units\n</project_instructions>`);
    }
    const conversations = await server.api(workspace.resource + '/conversations');
    expect(await conversations.json()).toEqual([expect.objectContaining({ id: conversationId })]);
  } finally {
    await rm(path.join(server.dataDir, 'assistant-prompt.md'), { force: true });
    events.close();
  }
});

test('parallel read and work subagents stream their tool progress and isolate failures', async () => {
  await writeFile(path.join(workspace.directory, 'evidence.txt'), 'Parallel reading evidence');
  const events = await conversationEvents();
  try {
    let current: ConversationSnapshot = (await events.read()).snapshot;
    expect((await message('[SUBAGENT:PARALLEL]')).status).toBe(202);
    let progress = '';
    while (!progress.includes('Read (read) — 已完成') || !progress.includes('Write (work) — 已完成')) {
      const { keep, snapshot } = await events.read();
      current = { ...snapshot, messages: [...current.messages.slice(0, keep), ...snapshot.messages] };
      expect(current.run?.status === 'accepted' || current.run?.status === 'running').toBe(true);
      progress = current.messages.find(item => item.toolName === 'subagent' && item.pending)?.text ?? '';
    }
    model.releaseLongSubagent();
    const finished = await waitForRun();
    expect(await readFile(path.join(workspace.directory, 'result.txt'), 'utf8')).toBe('Verified by child');
    const toolset = [...readSubagentTools, 'write', 'edit', process.platform === 'win32' ? 'powershell' : 'bash'].sort();
    expect(model.subagentRequests.filter(request => request.task === '[CHILD:WORK]')).toContainEqual(expect.objectContaining({ tools: toolset }));
    const tool = (await savedMessages()).find(item => item.toolName === 'subagent');
    expect(tool?.details?.tasks).toEqual([
      expect.objectContaining({ label: 'Read', status: 'completed', output: expect.stringContaining('Parallel reading evidence') }),
      expect.objectContaining({ label: 'Write', status: 'completed', output: expect.stringContaining('result.txt') }),
      expect.objectContaining({ label: 'Failure', status: 'failed', error: expect.stringContaining('Test authentication failure') }),
      expect.objectContaining({ label: 'Long reply', status: 'completed', output: 'x'.repeat(23_998) + '…' }),
    ]);
    const reply = finished.messages.at(-1)?.text;
    for (const text of ['Read (read) — 已完成', 'Write (work) — 已完成', 'Failure (read) — 失败', 'Test authentication failure'])
      expect(reply).toContain(text);
  } finally {
    model.releaseLongSubagent();
    events.close();
  }
});

test('stopping a parent aborts all four running subagents and does not start queued tasks', async () => {
  const run = await (await message('[SUBAGENT:STOP]')).json();
  await expect.poll(() => model.holdingSubagents.size).toBe(4);
  expect(await (await api('/stop', { ...json('POST', { id: run.id }), signal: AbortSignal.timeout(5_000) })).json())
    .toMatchObject({ id: run.id, status: 'cancelled' });
  await expect.poll(() => model.holdingSubagents.size).toBe(0);
  expect(model.subagentRequests.map(request => request.task).sort()).toEqual(
    Array.from({ length: 4 }, (_, i) => `[CHILD:HOLD ${i + 1}]`),
  );
  const tool = (await savedMessages()).find(item => item.toolName === 'subagent');
  expect(tool?.details?.tasks).toEqual(Array.from({ length: 6 }, (_, i) => expect.objectContaining({ label: `Hold ${i + 1}`, status: 'aborted' })));
  expect((await message('继续讨论')).status).toBe(202);
  expect((await waitForRun()).messages.at(-1)?.text).toBe('测试回答');
  expect(server.output).not.toMatch(/unhandledRejection|uncaughtException/i);
});

test('disconnecting the event stream keeps generation alive; competing sends fail and stop actually cancels', async () => {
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
  const response = await api('/stop', json('POST', { id: randomUUID() }));
  expect(response.status).toBe(200);
  expect(await snapshot()).toMatchObject({ run: null, messages: [] });
  const missing = workspace.resource + '/conversations/' + randomUUID();
  expect((await server.api(missing)).status).toBe(404);
  expect((await message('开始讨论')).status).toBe(202);
  expect((await waitForRun()).messages.at(-1)?.text).toBe('测试回答');
});

test('stopping an unconfirmed send rejects late delivery and removes an already queued copy', async () => {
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

test('images remain downloadable from conversation history after the runtime is reloaded', async () => {
  const data = 'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAO0lEQVRIiWMwTptJU8QwakHaaBDNHE1FxqMZbeZoUWE8WpqmjVY4xqNVZtpoq2LmaMMrbbTpOHNQt64BpuTIPb7rfhkAAAAASUVORK5CYII=';
  await message('请看截图', { clips: [{ path: 'figure.png', data }] });
  const saved = await waitForRun();
  const url = saved.messages.find(item => item.role === 'user')!.images![0].url;
  await server.restart();
  const response = await fetch(server.origin + url);
  expect(response.status).toBe(200);
  expect(response.headers.get('Content-Type')).toBe('image/png');
  expect(response.headers.get('Cache-Control')).toContain('private');
  expect(Buffer.from(await response.arrayBuffer())).toEqual(Buffer.from(data, 'base64'));
  expect((await fetch(server.origin + url.replace('index=0', 'index=1'))).status).toBe(404);
  expect((await api('/images?message=invalid&index=0')).status).toBe(400);
});

test('unknown models fail explicitly and unreadable references do not save a question', async () => {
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
  await message('[FAIL]');
  const failed = await waitForRun('failed');
  expect(failed.error).toContain('Test authentication failure');
  expect(await activity()).toEqual({ state: 'failed', finishedAt: failed.run?.finishedAt });
});

test('a skill command sends the installed skill and keeps the command readable in conversation history', async () => {
  const { skills }: SkillsSettingsData = await (await server.api('/settings/skills')).json();
  const research = skills.find(entry => entry.id === 'builtin:research');
  expect(research).toMatchObject({ enabled: true, removable: false });
  const builtin = skills.filter(entry => entry.scope === 'builtin').map(entry => entry.name);
  for (const handbook of ['research-idea', 'exploration', 'formal-research', 'paper-review', 'paper-lookup', 'research-figures']) {
    expect(builtin).not.toContain(handbook);
  }
  const command = '/skill:research 这个选题怎么查新？';
  expect((await message(command)).status).toBe(202);
  const finished = await waitForRun();
  const prompt = model.systemPrompts.at(-1);
  expect(prompt).toContain('<name>research</name>');
  expect(prompt).not.toMatch(/research-idea|paper-review|formal-research|paper-lookup|<name>exploration</);
  expect(model.userTurns.at(-1)).toContain(research!.path);
  expect(model.userTurns.at(-1)).toContain('research-idea/paper-discovery/REFERENCE.md');
  expect(model.userTurns.at(-1)).toContain('research-idea/REFERENCE.md');
  expect(model.userTurns.at(-1)).toContain('formal-research/paper-review/REFERENCE.md');
  expect(model.userTurns.at(-1)).toContain('research-idea/literature.md');
  expect(model.userTurns.at(-1)).toContain('research-idea/ideation.md');
  expect(model.userTurns.at(-1)).toContain('research-idea/validation.md#查新与比较');
  expect(model.userTurns.at(-1)).toContain('exploration/REFERENCE.md');
  expect(model.userTurns.at(-1)).toContain('formal-research/writing/REFERENCE.md');
  expect(model.userTurns.at(-1)).toContain('这个选题怎么查新？');
  expect(finished.messages.find(item => item.role === 'user')?.text).toBe(command);
  await server.restart();
  expect((await snapshot()).messages.find(item => item.role === 'user')?.text).toBe(command);
});

test('custom skills are scoped, update an open session on the next turn, and can only be deleted from their own direct directory', { timeout: 35_000 }, async () => {
  const name = 'lab-measurement';
  const url = '/settings/skills';
  const scoped = `${url}?workspaceId=${workspace.id}`;
  const userRoot = path.join(server.dataDir, 'skills');
  const workspaceRoot = path.join(workspace.directory, '.pi', 'skills');
  const userFile = path.join(userRoot, name, 'SKILL.md');
  const localFile = path.join(workspaceRoot, name, 'SKILL.md');
  const userId = `user:${name}`;
  const localId = `workspace:${workspace.id}:${name}`;
  const toggle = async (id: string, enabled: boolean) => {
    const response = await server.api(url, json('PATCH', { id, enabled, workspaceId: workspace.id }));
    expect(response.status).toBe(200);
    const data: SkillsSettingsData = await response.json();
    expect(data.skills).toContainEqual(expect.objectContaining({ id, enabled }));
  };
  const deleteEntry = (id: string) => server.api(`${scoped}&id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  async function skill(file: string, instructions: string, skillName = name) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, `---\nname: ${skillName}\ndescription: Measurement units\n---\n${instructions}\n`);
  }
  const events = await conversationEvents();
  try {
    await events.read();
    await skill(userFile, 'Global instructions');
    expect((await server.api(`${url}?workspaceId=../invalid`)).status).toBe(400);
    expect((await server.api(`${url}?workspaceId=${randomUUID()}`)).status).toBe(404);
    const global: SkillsSettingsData = await (await server.api(url)).json();
    expect(global.userSkillsDir).toBe(userRoot);
    expect(global.skills).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'builtin:skill-installer', scope: 'builtin', enabled: true, removable: false }),
      expect.objectContaining({ id: userId, scope: 'user', path: userFile, removable: true }),
    ]));

    const command = `/skill:${name} Choose a unit`;
    async function turn(instructions?: string) {
      const response = await message(command);
      expect(response.status).toBe(202);
      const { id } = await response.json();
      await expect.poll(async () => (await snapshot()).run).toMatchObject({ id, status: 'completed' });
      if (instructions) expect(model.userPrompts.at(-1)).toContain(instructions);
      else expect(model.userPrompts.at(-1)).toBe(command);
      expect(model.systemPrompts.at(-1)?.includes(`<name>${name}</name>`)).toBe(Boolean(instructions));
    }
    await turn('Global instructions');
    await skill(localFile, 'Workspace instructions');
    const local: SkillsSettingsData = await (await server.api(scoped)).json();
    expect(local.skills).toContainEqual(expect.objectContaining({ id: localId, scope: 'workspace', path: localFile, enabled: true }));
    expect((await (await server.api(url)).json()).skills).not.toContainEqual(expect.objectContaining({ id: localId }));
    await turn('Workspace instructions');
    await skill(localFile, 'Updated workspace instructions');
    const now = new Date();
    await utimes(localFile, now, new Date(now.getTime() + 1_000));
    await turn('Updated workspace instructions');
    await toggle(localId, false);
    await turn('Global instructions');
    await toggle(userId, false);
    await turn();

    expect((await deleteEntry('builtin:skill-installer')).status).toBe(403);
    expect((await deleteEntry('workspace:../../outside')).status).toBe(400);
    const outside = path.join(workspace.directory, 'outside', 'SKILL.md');
    await skill(outside, 'Do not remove', 'outside');
    await symlink(path.dirname(outside), path.join(workspaceRoot, 'outside'), 'junction');
    expect((await deleteEntry(`workspace:${workspace.id}:outside`)).status).toBe(404);
    expect(await readFile(outside, 'utf8')).toContain('Do not remove');
    const removed = await deleteEntry(localId);
    expect(removed.status).toBe(200);
    expect((await removed.json()).skills).not.toContainEqual(expect.objectContaining({ id: localId }));
    await expect(readFile(localFile)).rejects.toMatchObject({ code: 'ENOENT' });
    expect((await deleteEntry(userId)).status).toBe(200);
    await expect(readFile(userFile)).rejects.toMatchObject({ code: 'ENOENT' });
    await skill(userFile, 'Reinstalled instructions');
    await turn('Reinstalled instructions');
  } finally {
    events.close();
    await rm(path.dirname(userFile), { recursive: true, force: true });
  }
});

test('workspace root AGENTS.md is visible, updates an open session, and ignores parent or nested AGENTS.md', async () => {
  const pi = path.join(workspace.directory, '.pi');
  const agentsFile = path.join(workspace.directory, 'AGENTS.md');
  const nestedRepo = path.join(workspace.directory, 'papers', 'repo');
  const events = await conversationEvents();
  try {
    await events.read();
    await writeFile(path.join(workspace.directory, 'public.md'), 'Visible material');
    await mkdir(nestedRepo, { recursive: true });
    await writeFile(path.join(nestedRepo, 'AGENTS.md'), 'Nested paper repo rule');
    await writeFile(path.join(pi, 'memory.md'), 'Legacy memory entry');
    const skillDir = path.join(pi, 'skills', 'notes');
    await mkdir(skillDir, { recursive: true });
    await writeFile(path.join(skillDir, 'SKILL.md'), '---\nname: notes\ndescription: Record notes\n---\n');
    const firstLine = '研究目标：核实化合物的测量单位。';
    await writeFile(agentsFile, firstLine);

    const files = await server.api(`${workspace.resource}/files`);
    expect(files.status).toBe(200);
    expect((await files.json()).map((entry: { path: string }) => entry.path).sort()).toEqual(['AGENTS.md', 'papers', 'public.md']);
    expect(await (await server.api(`${workspace.resource}/files?q=SKILL`)).json()).toEqual([]);

    async function turn(text: string) {
      const response = await message(text);
      expect(response.status).toBe(202);
      const { id } = await response.json();
      await expect.poll(async () => (await snapshot()).run).toMatchObject({ id, status: 'completed' });
      return model.systemPrompts.at(-1);
    }
    const firstPrompt = await turn('What is the goal?');
    expect(firstPrompt).toContain(`<project_instructions path="${agentsFile}">\n${firstLine}\n</project_instructions>`);
    expect(firstPrompt).not.toMatch(/Nested paper repo rule|Legacy memory entry|仓库开发约定/);

    const secondLine = '所有实验结果优先保留三位有效数字。';
    await writeFile(agentsFile, secondLine);
    const updatedPrompt = await turn('What changed?');
    expect(updatedPrompt).toContain(`<project_instructions path="${agentsFile}">\n${secondLine}\n</project_instructions>`);
    expect(updatedPrompt).not.toContain(firstLine);

    await rm(agentsFile);
    expect(await turn('What applies now?')).not.toContain('<project_instructions');
  } finally { events.close(); }
});

test('the global assistant prompt uses the bundled default, updates live in an open conversation, and stays cleared', async () => {
  const url = '/settings/assistant-prompt';
  const defaultPrompt = await readFile(path.resolve('src/app/conversations/prompts/assistant-prompt.default.md'), 'utf8');
  const workspacePi = path.join(workspace.directory, '.pi');
  await writeFile(path.join(workspacePi, 'APPEND_SYSTEM.md'), 'Workspace prompt marker');
  await writeFile(path.join(server.dataDir, 'pi/APPEND_SYSTEM.md'), 'Runtime prompt marker');
  expect(await (await server.api(url)).json()).toEqual({ prompt: defaultPrompt });
  expect((await server.api(url, json('PUT', { prompt: 1 }))).status).toBe(400);
  expect((await server.api(url, { ...json('PUT', { prompt: 'Foreign prompt' }), headers: { Origin: 'http://foreign.example' } })).status).toBe(403);

  try {
    await message('Default question');
    await waitForRun();
    expect(model.systemPrompts.at(-1)).toContain(defaultPrompt);
    expect(model.systemPrompts.at(-1)).not.toMatch(/Workspace prompt marker|Runtime prompt marker/);

    const prompt = 'Use SI units.\nCite the original sources.';
    expect((await server.api(url, json('PUT', { prompt }))).status).toBe(200);
    await server.restart();
    expect(await (await server.api(url)).json()).toEqual({ prompt });

    const events = await conversationEvents();
    try {
      await events.read();
      await message('First question');
      await waitForRun();
      expect(model.systemPrompts.at(-1)).toContain(prompt);
      expect(model.systemPrompts.at(-1)).not.toContain(defaultPrompt);
      expect(model.systemPrompts.at(-1)).not.toMatch(/Workspace prompt marker|Runtime prompt marker/);

      expect((await server.api(url, json('PUT', { prompt: '' }))).status).toBe(200);
      await message('Second question');
      const current = await waitForRun();
      expect(model.systemPrompts.at(-1)).not.toContain(defaultPrompt);
      expect(model.systemPrompts.at(-1)).not.toMatch(/Use SI units|Workspace prompt marker|Runtime prompt marker/);
      expect(current.messages.filter(message => message.role === 'user').map(message => message.text))
        .toEqual(['Default question', 'First question', 'Second question']);
    } finally {
      events.close();
    }

    await server.restart();
    expect(await (await server.api(url)).json()).toEqual({ prompt: '' });
  } finally {
    await rm(path.join(server.dataDir, 'assistant-prompt.md'), { force: true });
  }
});

test('current reading and quotes reach the model without altering user text, live or restored', async () => {
  await writeFile(path.join(workspace.directory, 'note.md'), '# 阅读笔记');
  const quote: TextQuote = { path: 'note.md', mode: 'preview', text: '阅读笔记' };
  await writeFile(path.join(workspace.directory, 'article.pdf'), '%PDF-1.7');
  const text = '解释这一段。\n\n<research-workbench-materials>这是用户自己输入的文字</research-workbench-materials>';
  await message(text, { reading: { path: 'article.pdf', page: 37 }, quotes: [quote] });
  const live = await waitForRun();
  expect(live.messages.filter(item => item.role === 'user')).toEqual([expect.objectContaining({ text, quotes: [quote] })]);
  const received = model.userTurns.at(-1);
  for (const detail of ['article.pdf', '37', 'note.md', '阅读笔记', text]) expect(received).toContain(detail);
  await server.restart();
  expect((await snapshot()).messages).toEqual(live.messages);
});

test('comparison readings reach the model and a missing comparison does not block the primary reading', async () => {
  await writeFile(path.join(workspace.directory, 'paper.pdf'), '%PDF-1.7');
  const reading = { path: 'paper.pdf', page: 3 };
  const secondaryReading = { path: 'paper.pdf', page: 9 };
  expect((await message('Compare the two pages', { reading, secondaryReading })).status).toBe(202);
  await waitForRun();
  expect(model.userTurns.at(-1)).toContain(JSON.stringify(reading));
  expect(model.userTurns.at(-1)).toContain('对照阅读文档：\n' + JSON.stringify(secondaryReading));

  const missing = { path: 'externally-deleted.md', mode: 'preview' } as const;
  await writeFile(path.join(workspace.directory, missing.path), '# Comparison');
  await unlink(path.join(workspace.directory, missing.path));
  const response = await message('Explain the primary page alone', { reading, secondaryReading: missing });
  expect(response.status).toBe(202);
  const { id } = await response.json();
  await expect.poll(async () => (await snapshot()).run).toMatchObject({ id, status: 'completed' });
  const turn = model.userTurns.at(-1);
  expect(turn).toContain(JSON.stringify(reading));
  expect(turn).not.toContain(missing.path);
  expect(turn).not.toContain('对照阅读文档');
});

test('assistant excerpts reach the model and retain their source after a restart', async () => {
  await message('先解释一下');
  const first = await waitForRun();
  const reply = first.messages.find(item => item.role === 'assistant')!;
  const quote = { messageId: reply.id, text: '测试' };
  expect((await message('引用不存在的消息', { quotes: [{ ...quote, messageId: 'missing' }] })).status).toBe(404);

  const text = '这句话是什么意思？';
  expect((await message(text, { quotes: [quote] })).status).toBe(202);
  const second = await waitForRun();
  expect(second.messages.filter(item => item.role === 'user').at(-1)).toMatchObject({ text, quotes: [quote] });
  expect(model.userTurns.at(-1)).toContain(reply.id);
  expect(model.userTurns.at(-1)).toContain(quote.text);
  await server.restart();
  expect((await snapshot()).messages).toEqual(second.messages);
});

test('opening a document from a conversation tells the workspace reader which file and page to display', async () => {
  await writeFile(path.join(workspace.directory, 'paper.pdf'), '%PDF-1.7');
  const events = await subscribe(server.origin + '/api' + workspace.resource + '/events', 'reader');
  try {
    expect((await message('[OPEN]')).status).toBe(202);
    await waitForRun();
    expect(await events.read()).toMatchObject({ conversationId, path: 'paper.pdf', page: 3 });
    expect((await message('[OPEN-BESIDE]')).status).toBe(202);
    expect(await events.read()).toMatchObject({ conversationId, path: 'paper.pdf', page: 3, pane: 'beside' });
    await waitForRun();
  } finally { events.close(); }
});

test('unsupported image input fails without saving the question', async () => {
  await message('解释截图', { model: 'test/text-only', clips: [{ path: 'article.pdf', page: 2, data: Buffer.from('screenshot').toString('base64') }] });
  const failed = await waitForRun('failed');
  expect(failed.error).toContain('不支持图片');
  expect(failed.messages).toEqual([]);
});

test('questions wait for a clicked choice, survive reconnect and persist the answer in conversation history', async () => {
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
  await message('[ASK]');
  await expect.poll(async () => (await snapshot()).messages.some(item => item.question)).toBe(true);
  const question = (await snapshot()).messages.find(item => item.question)!.question!;
  expect((await api('/answers', json('POST', { id: question.id, answer: value }))).status).toBe(200);
  expect((await waitForRun(value === null ? 'cancelled' : 'completed')).messages.find(item => item.question)?.question?.answer).toBe(value);
});

test('stopping a waiting question releases the run and rejects stale replies', async () => {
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
