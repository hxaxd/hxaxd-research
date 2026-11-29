import 'server-only';

import type { ModelRuntime, SessionManager } from '@earendil-works/pi-coding-agent';

import { text as t } from '@/app/i18n/server.mjs';
import { ApiError } from '@/shared/http/api-error';

import type { ConversationSnapshot } from '../schema';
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
  questions: Map<string, (answer: string | null) => void>;
};

type RecentConversation = Pick<ConversationSnapshot, 'revision' | 'run' | 'error'>;
const recentConversationLimit = 128;

export class ConversationSubscriptions {
  private readonly conversations = new Map<string, LiveConversation>();
  private readonly recent = new Map<string, RecentConversation>();

  constructor(private readonly workspaceDir: string) {}

  get(key: string) { return this.conversations.get(key); }

  lastRun(key: string) { return this.recent.get(key)?.run ?? null; }

  remove(key: string) {
    this.conversations.delete(key);
    this.recent.delete(key);
  }

  record(workspaceId: string, id: string, runtime?: ModelRuntime, manager?: SessionManager) {
    const key = `${workspaceId}/${id}`;
    let record = this.conversations.get(key);
    if (record?.removing) throw new ApiError(404, 'not_found', t('errors.conversationMissing'));
    if (!record) {
      record = {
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
      if (!oldest.done) this.recent.delete(oldest.value);
    }
  }
}
