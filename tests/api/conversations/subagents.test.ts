import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from 'vitest';
import type { ConversationSnapshot } from '@/app/conversations/schema';
import { json } from '../../support/workbench-server.mjs';
import { createConversation } from './fixture';

const readSubagentTools = ['get_workspace_context', 'read', 'read_pdf_pages'];

test('a single default-read subagent inherits active resources but not the parent conversation', async () => {
  const { server, workspace, model, conversationId, message, waitForRun, conversationEvents, savedMessages } = await createConversation();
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
  const { workspace, model, message, waitForRun, conversationEvents, savedMessages } = await createConversation();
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
  const { server, model, api, message, waitForRun, savedMessages } = await createConversation();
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
