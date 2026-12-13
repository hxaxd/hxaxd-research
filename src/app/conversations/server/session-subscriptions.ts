import 'server-only';

import type { ModelRuntime, SessionManager } from '@earendil-works/pi-coding-agent';

import { text as t } from '@/app/i18n/server.mjs';
import { ApiError } from '@/shared/http/api-error';

import type { Conversation, ConversationActivity, ConversationSnapshot, UserQuestion, WorkspaceConversationEvent } from '../schema';
import { isRunning } from '../task-status';
import { toolArgumentSummary } from '../tool-summary';
import { listConversations, openConversation } from './conversations';
import { readConversationHistory, readHistoryContextUsage } from './history';
import { sessionUsage, type SessionExecutionState } from './session-execution';
import { queuedMessage, readQueue, type PendingSubmission } from './session-submissions';

export type LiveConversation = SessionExecutionState & {
  listeners: Set<(snapshot: ConversationSnapshot) => void>;
  queue: PendingSubmission[];
  execution?: Promise<unknown>;
  removing?: boolean;
  controller?: AbortController;
  requestDigest?: string;
  workspaceId: string;
  id: string;
  activityKey?: string;
  compactionStartedAt?: string;
  questions: Map<string, { question: UserQuestion; finish: (answer: string | null) => void }>;
};

type RecentConversation = Pick<ConversationSnapshot, 'revision' | 'run' | 'error'>;
const recentConversationLimit = 128;
type WorkspaceListener = (event: WorkspaceConversationEvent) => void;

export class ConversationSubscriptions {
  private readonly conversations = new Map<string, LiveConversation>();
  private readonly recent = new Map<string, RecentConversation>();
  private readonly workspaces = new Map<string, Set<WorkspaceListener>>();

  constructor(private readonly workspaceDir: string) {}

  get(key: string) { return this.conversations.get(key); }

  lastRun(key: string) { return this.recent.get(key)?.run ?? null; }

  private activityFor(workspaceId: string, id: string): ConversationActivity {
    const key = `${workspaceId}/${id}`;
    const record = this.conversations.get(key);
    const run = (record?.snapshot ?? this.recent.get(key))?.run;
    if (record) {
      const startedAt = run?.startedAt;
      const queueCount = record.queue.length;
      if (record.snapshot.compacting) return { state: 'compacting', startedAt: record.compactionStartedAt ?? startedAt };
      const question = record.questions.size ? [...record.questions.values()].at(-1)?.question : undefined;
      if (question) return { state: 'waiting', detail: question.prompt, startedAt, queueCount };
      if (record.execution || isRunning(run)) {
        const tool = record.snapshot.messages.findLast(message => message.pending);
        return { state: 'running', detail: tool ? (toolArgumentSummary(tool) || tool.toolName || '').slice(0, 200) : '', startedAt, queueCount };
      }
    }
    if (run?.status === 'failed' || run?.status === 'completed') return { state: run.status, finishedAt: run.finishedAt };
    return { state: 'idle' };
  }

  private withActivity(item: Conversation) {
    return { ...item, activity: this.activityFor(item.workspaceId, item.id) };
  }

  async list(workspaceId: string) {
    const conversations = await listConversations(this.workspaceDir, workspaceId);
    return conversations.map(item => this.withActivity(item));
  }

  subscribeWorkspace(workspaceId: string, send: WorkspaceListener, onError: (error: unknown) => void) {
    // A missing conversation in the initial snapshot causes the client to discard its draft.
    let changes: Map<string, Conversation | null> | undefined = new Map();
    const listener: WorkspaceListener = event => {
      if (!changes) return send(event);
      if ('conversation' in event) changes.set(event.conversation.id, event.conversation);
      if ('removed' in event) changes.set(event.conversationId, null);
    };
    const listeners = this.workspaces.get(workspaceId) ?? new Set<WorkspaceListener>();
    listeners.add(listener);
    this.workspaces.set(workspaceId, listeners);
    listConversations(this.workspaceDir, workspaceId).then(items => {
      if (!changes) return;
      const byId = new Map(items.map(item => [item.id, item]));
      for (const [id, item] of changes) {
        if (item) byId.set(id, item);
        else byId.delete(id);
      }
      changes = undefined;
      send({ conversations: Array.from(byId.values(), item => this.withActivity(item)) });
    }).catch(onError);
    return () => {
      changes = undefined;
      listeners.delete(listener);
      if (!listeners.size) this.workspaces.delete(workspaceId);
    };
  }

  private publish(workspaceId: string, event: WorkspaceConversationEvent) {
    for (const listener of this.workspaces.get(workspaceId) ?? []) listener(event);
  }

  changed(conversation: Conversation) {
    this.publish(conversation.workspaceId, { conversation: this.withActivity(conversation) });
    return conversation;
  }

  remove(workspaceId: string, id: string) {
    const key = `${workspaceId}/${id}`;
    this.conversations.delete(key);
    this.recent.delete(key);
    this.publish(workspaceId, { conversationId: id, removed: true });
  }

  record(workspaceId: string, id: string, runtime?: ModelRuntime, manager?: SessionManager) {
    const key = `${workspaceId}/${id}`;
    let record = this.conversations.get(key);
    if (record?.removing) throw new ApiError(404, 'not_found', t('errors.conversationMissing'));
    if (!record) {
      manager ??= openConversation(this.workspaceDir, workspaceId, id);
      const queue = readQueue(manager);
      record = {
        workspaceId, id, manager, queue,
        activityKey: JSON.stringify(this.activityFor(workspaceId, id)),
        snapshot: this.snapshot(workspaceId, id, runtime, manager, queue),
        listeners: new Set(),
        questions: new Map(),
      };
      this.conversations.set(key, record);
    } else if (!record.execution && runtime) {
      record.snapshot = this.snapshot(workspaceId, id, runtime, manager);
    }
    return record;
  }

  snapshot(workspaceId: string, id: string, runtime?: ModelRuntime, manager?: SessionManager, queue?: PendingSubmission[]): ConversationSnapshot {
    const key = `${workspaceId}/${id}`;
    const record = this.conversations.get(key);
    if (record?.removing) throw new ApiError(404, 'not_found', t('errors.conversationMissing'));
    if (record?.execution) return record.snapshot;
    const latest = record?.snapshot ?? this.recent.get(key);
    const session = record?.session?.agent;
    const history = record?.manager ?? manager ?? openConversation(this.workspaceDir, workspaceId, id);
    const model = history.getBranch().findLast(entry => entry.type === 'model_change');
    const contextWindow = model ? runtime?.getModel(model.provider, model.modelId)?.contextWindow : undefined;
    return {
      revision: latest?.revision ?? 0,
      run: latest?.run ?? null,
      error: latest?.error ?? null,
      queue: (record?.queue ?? queue ?? readQueue(history)).map(queuedMessage),
      messages: readConversationHistory(history, workspaceId, id),
      contextUsage: session ? sessionUsage(session) : readHistoryContextUsage(history, contextWindow),
      compacting: false,
    };
  }

  subscribe(workspaceId: string, id: string, runtime: ModelRuntime, listener: (snapshot: ConversationSnapshot) => void) {
    const record = this.record(workspaceId, id, runtime);
    record.listeners.add(listener);
    listener(record.snapshot);
    return () => {
      record.listeners.delete(listener);
      this.release(`${workspaceId}/${id}`, record);
    };
  }

  emit(record: LiveConversation, run = record.snapshot.run) {
    record.snapshot = {
      ...record.snapshot, run: run && { ...run },
      revision: record.snapshot.revision + 1, queue: record.queue.map(queuedMessage),
    };
    for (const listener of record.listeners) listener(record.snapshot);
    if (record.removing) return;
    if (record.snapshot.compacting) record.compactionStartedAt ??= new Date().toISOString();
    else record.compactionStartedAt = undefined;
    const activity = this.activityFor(record.workspaceId, record.id);
    const key = JSON.stringify(activity);
    if (record.activityKey !== key) {
      record.activityKey = key;
      this.publish(record.workspaceId, { conversationId: record.id, activity });
    }
  }

  release(key: string, record: LiveConversation) {
    if (record.execution || record.removing || record.listeners.size || this.conversations.get(key) !== record) return;
    record.session?.agent.dispose();
    record.session = undefined;
    if (record.queue.length) return;
    this.conversations.delete(key);
    const { revision, run, error } = record.snapshot;
    if (!run) return;
    this.recent.delete(key);
    this.recent.set(key, { revision, run, error });
    if (this.recent.size > recentConversationLimit) {
      const oldest = this.recent.keys().next().value!;
      this.recent.delete(oldest);
      const [workspaceId, conversationId] = oldest.split('/');
      if (!this.conversations.has(oldest)) this.publish(workspaceId, { conversationId, activity: { state: 'idle' } });
    }
  }
}
