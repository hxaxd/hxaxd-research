import 'server-only';

import type { ModelRuntime, SessionManager } from '@earendil-works/pi-coding-agent';

import { text as t } from '@/app/i18n/server.mjs';
import { ApiError } from '@/shared/http/api-error';

import type { ConversationActivity, ConversationSnapshot, UserQuestion, WorkspaceConversationEvent } from '../schema';
import { toolArgumentSummary } from '../tool-summary';
import { openConversation } from './conversations';
import { readConversationHistory, readHistoryContextUsage } from './history';
import { sessionUsage, type SessionExecutionState } from './session-execution';
import { queuedMessage, type PendingSubmission } from './session-submissions';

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

  activityFor(workspaceId: string, id: string): ConversationActivity {
    const key = `${workspaceId}/${id}`;
    const record = this.conversations.get(key);
    const run = (record?.snapshot ?? this.recent.get(key))?.run;
    if (record) {
      const startedAt = run?.startedAt;
      const queueCount = record.queue.length;
      if (record.snapshot.compacting) return { state: 'compacting', startedAt: record.compactionStartedAt ?? startedAt };
      const question = record.questions.size ? [...record.questions.values()].at(-1)?.question : undefined;
      if (question) return { state: 'waiting', detail: question.prompt, startedAt, queueCount };
      if (record.execution || run?.status === 'accepted' || run?.status === 'running') {
        const tool = record.snapshot.messages.findLast(message => message.pending);
        return { state: 'running', detail: tool ? (toolArgumentSummary(tool) || tool.toolName || '').slice(0, 200) : '', startedAt, queueCount };
      }
    }
    if (run?.status === 'failed' || run?.status === 'completed') return { state: run.status, finishedAt: run.finishedAt };
    return { state: 'idle' };
  }

  workspaceActivities(workspaceId: string) {
    const prefix = `${workspaceId}/`;
    return [...new Set([...this.conversations.keys(), ...this.recent.keys()])].flatMap(key => {
      if (!key.startsWith(prefix) || this.conversations.get(key)?.removing) return [];
      const conversationId = key.slice(prefix.length);
      const activity = this.activityFor(workspaceId, conversationId);
      return activity.state === 'idle' ? [] : [{ conversationId, activity }];
    });
  }

  subscribeWorkspace(workspaceId: string, listener: WorkspaceListener) {
    const listeners = this.workspaces.get(workspaceId) ?? new Set();
    listeners.add(listener);
    this.workspaces.set(workspaceId, listeners);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) this.workspaces.delete(workspaceId);
    };
  }

  private publish(workspaceId: string, event: WorkspaceConversationEvent) {
    for (const listener of this.workspaces.get(workspaceId) ?? []) listener(event);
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
      record = {
        workspaceId, id,
        activityKey: JSON.stringify(this.activityFor(workspaceId, id)),
        snapshot: this.snapshot(workspaceId, id, runtime, manager),
        listeners: new Set(),
        queue: [],
        questions: new Map(),
      };
      this.conversations.set(key, record);
    } else if (!record.execution && runtime) {
      record.snapshot = this.snapshot(workspaceId, id, runtime, manager);
    }
    return record;
  }

  snapshot(workspaceId: string, id: string, runtime?: ModelRuntime, manager?: SessionManager): ConversationSnapshot {
    const key = `${workspaceId}/${id}`;
    const record = this.conversations.get(key);
    if (record?.removing) throw new ApiError(404, 'not_found', t('errors.conversationMissing'));
    if (record?.execution) return record.snapshot;
    const latest = record?.snapshot ?? this.recent.get(key);
    const session = record?.session?.agent;
    const history = session?.sessionManager ?? manager ?? openConversation(this.workspaceDir, workspaceId, id);
    const model = history.getBranch().findLast(entry => entry.type === 'model_change');
    const contextWindow = model ? runtime?.getModel(model.provider, model.modelId)?.contextWindow : undefined;
    return {
      revision: latest?.revision ?? 0,
      run: latest?.run ?? null,
      error: latest?.error ?? null,
      queue: record?.queue.map(queuedMessage) ?? [],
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
      const oldest = this.recent.keys().next();
      if (!oldest.done) {
        this.recent.delete(oldest.value);
        const [workspaceId, conversationId] = oldest.value.split('/');
        if (!this.conversations.has(oldest.value)) this.publish(workspaceId, { conversationId, activity: { state: 'idle' } });
      }
    }
  }
}
