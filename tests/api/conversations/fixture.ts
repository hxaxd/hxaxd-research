import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, expect, onTestFinished } from 'vitest';
import type { Conversation, ConversationSnapshot, SendMessage } from '@/app/conversations/schema';
import { startModelServer } from '../../support/model-server';
import { json, startWorkbenchServer } from '../../support/workbench-server.mjs';
import { subscribe } from '../../support/server-events';

let server: Awaited<ReturnType<typeof startWorkbenchServer>>;
let model: Awaited<ReturnType<typeof startModelServer>>;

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
afterAll(async () => { await server?.close(); await model?.close(); });

export async function createConversation() {
  const workspace = await server.createWorkspace();
  const conversationId = randomUUID();
  const resource = workspace.resource + '/conversations/' + conversationId;
  const response = await server.api(workspace.resource + '/conversations', json('POST', { id: conversationId, name: '讨论' }));
  expect(response.status).toBe(201);
  model.userPrompts.length = 0;
  model.subagentRequests.length = 0;
  model.compactionPrompts.length = 0;
  model.imageUrls.length = 0;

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
  async function savedMessages() {
    const history = await readFile(path.join(workspace.directory, '.pi', 'sessions', `${conversationId}.jsonl`), 'utf8');
    return history.trimEnd().split('\n').map(line => JSON.parse(line)).filter(entry => entry.type === 'message')
      .map(({ message }) => message as { role: string; toolName?: string; details?: { tasks?: unknown[] } });
  }

  onTestFinished(async () => {
    model.releaseCompaction();
    const response = await api();
    if (response.status === 404) return;
    expect(response.status).toBe(200);
    const { run } = await response.json() as ConversationSnapshot;
    if (run?.status === 'running') await api('/stop', json('POST', { id: run.id }));
  });
  return {
    server, workspace, model, conversationId, api, snapshot, message, waitForRun,
    conversationEvents, activity, savedMessages,
  };
}
