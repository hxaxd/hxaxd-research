import 'server-only';
import { text as t } from '@/app/i18n/server.mjs';

import { createHash } from 'node:crypto';
import type { ModelRuntime } from '@earendil-works/pi-coding-agent';

import type { ModelProviders } from '@/app/models/server/providers';
import type { AppConfig } from '@/app/config.mjs';
import type { ReaderController } from '@/app/reader/server/reader';
import { ApiError } from '@/shared/http/api-error';

import type { CompactConversation, ConversationRun, ConversationSnapshot, WorkspaceConversationEvent, UserQuestion } from '../schema';
import { isRunning } from '../task-status';
import { createConversation, deleteConversation, openConversation, renameConversation, requireConversation } from './conversations';
import { savedSubmissionDigest } from './history';
import { buildReadingContext } from './reading-context';
import { SessionExecution } from './session-execution';
import { SubmissionReceipts, queueEntryType, queuedMessage, type PendingSubmission } from './session-submissions';
import { ConversationSubscriptions, type LiveConversation } from './session-subscriptions';

const queueLimit = 8;

export class PiSessionRegistry {
  private readonly subscriptions: ConversationSubscriptions;
  private readonly receipts = new SubmissionReceipts();
  private readonly executor: SessionExecution;

  constructor(
    private readonly config: AppConfig,
    providers: ModelProviders,
    reader: ReaderController,
  ) {
    this.executor = new SessionExecution(config, providers, reader);
    this.subscriptions = new ConversationSubscriptions(config.workspaceDir);
  }

  snapshot(workspaceId: string, id: string, runtime?: ModelRuntime) {
    return this.subscriptions.snapshot(workspaceId, id, runtime);
  }

  subscribe(workspaceId: string, id: string, runtime: ModelRuntime, listener: (snapshot: ConversationSnapshot) => void) {
    return this.subscriptions.subscribe(workspaceId, id, runtime, listener);
  }

  list(workspaceId: string) {
    return this.subscriptions.list(workspaceId);
  }

  create(workspaceId: string, input: { id: string; name: string }) {
    return this.subscriptions.changed(createConversation(this.config.workspaceDir, workspaceId, input));
  }

  subscribeWorkspace(workspaceId: string, send: (event: WorkspaceConversationEvent) => void, onError: (error: unknown) => void) {
    return this.subscriptions.subscribeWorkspace(workspaceId, send, onError);
  }

  async send(workspaceId: string, id: string, input: PendingSubmission['input']) {
    const root = this.config.workspaceDir;
    const manager = openConversation(root, workspaceId, id);
    const conversation = { workspaceId, id };
    const key = `${workspaceId}/${id}`;
    const { queueIfBusy, ...message } = input;
    const requestDigest = createHash('sha256').update(JSON.stringify(message)).digest('hex');
    const previous = this.receipts.existing(key, input.id, requestDigest, this.subscriptions.get(key));
    if (previous) return previous;
    const savedDigest = savedSubmissionDigest(manager, input.id);
    if (savedDigest) {
      if (savedDigest !== requestDigest) throw new ApiError(409, 'conflict', t('errors.requestConflict'));
      return { id: input.id, status: 'received' as const };
    }
    this.requireSendable(key, queueIfBusy);
    const attachments = input.attachments && [...new Set(input.attachments)];
    let context: string | null;
    try {
      context = await buildReadingContext(root, workspaceId, manager, input.reading, input.secondaryReading, input.clips, input.quotes, attachments);
    } catch (error) {
      const existing = this.receipts.existing(key, input.id, requestDigest, this.subscriptions.get(key));
      if (existing) return existing;
      throw error;
    }
    // Reading files yields to other requests that can submit, stop, or remove this conversation.
    const record = this.subscriptions.record(workspaceId, id);
    const existing = this.receipts.existing(key, input.id, requestDigest, record);
    if (existing) return existing;
    this.requireSendable(key, queueIfBusy);
    const submission = { input: attachments ? { ...input, attachments } : input, context, requestDigest };
    if (!record.execution && (!record.queue.length || !record.snapshot.run)) return this.start(conversation, record, submission);
    if (record.queue.length >= queueLimit) throw new ApiError(409, 'queue_full', t('errors.conversationQueueFull'));
    record.manager.appendCustomEntry(queueEntryType, { id: input.id, submission });
    record.queue.push(submission);
    this.subscriptions.emit(record);
    return queuedMessage(submission);
  }

  removeQueued(workspaceId: string, id: string, messageId: string) {
    requireConversation(this.config.workspaceDir, workspaceId, id);
    return this.removeFromQueue(this.subscriptions.record(workspaceId, id), messageId);
  }

  private removeFromQueue(record: LiveConversation, messageId: string) {
    const index = record.queue.findIndex(item => item.input.id === messageId);
    if (index >= 0) {
      record.manager.appendCustomEntry(queueEntryType, { id: messageId });
      record.queue.splice(index, 1);
      this.subscriptions.emit(record);
    }
    this.subscriptions.release(`${record.workspaceId}/${record.id}`, record);
    return { removed: index >= 0 };
  }

  resumeQueue(workspaceId: string, id: string) {
    requireConversation(this.config.workspaceDir, workspaceId, id);
    const conversation = { workspaceId, id };
    const record = this.subscriptions.record(workspaceId, id);
    if (record.execution) return null;
    const next = record.queue.shift();
    if (next) return this.start(conversation, record, next);
    this.subscriptions.release(`${workspaceId}/${id}`, record);
    return null;
  }

  private ask(record: LiveConversation, question: UserQuestion, toolSignal?: AbortSignal) {
    const signal = toolSignal ? AbortSignal.any([toolSignal, record.controller!.signal]) : record.controller!.signal;
    if (signal.aborted) return Promise.resolve(null);
    return new Promise<string | null>(resolve => {
      const finish = (answer: string | null) => {
        signal.removeEventListener('abort', cancel);
        record.questions.delete(question.id);
        this.subscriptions.emit(record);
        resolve(answer);
      };
      const cancel = () => finish(null);
      record.questions.set(question.id, { question, finish });
      signal.addEventListener('abort', cancel, { once: true });
      this.subscriptions.emit(record);
    });
  }

  async answer(workspaceId: string, id: string, questionId: string, answer: string | null) {
    requireConversation(this.config.workspaceDir, workspaceId, id);
    const record = this.subscriptions.get(`${workspaceId}/${id}`);
    const question = record?.questions.get(questionId);
    if (!record || !question) throw new ApiError(409, 'question_closed', t('errors.questionClosed'));
    if (answer === null) await this.stopRun(workspaceId, id, record.snapshot.run!.id);
    else question.finish(answer);
    return { accepted: true };
  }

  private requireSendable(key: string, queueIfBusy = false) {
    const active = this.subscriptions.get(key);
    if (active?.removing) throw new ApiError(404, 'not_found', t('errors.conversationMissing'));
    if (active?.snapshot.compacting || (!queueIfBusy && (active?.execution || (active?.snapshot.run && active.queue.length))))
      throw new ApiError(409, 'busy', t('errors.conversationBusy'));
  }

  private start(conversation: { workspaceId: string; id: string }, record: LiveConversation, submission: PendingSubmission) {
    const { workspaceId, id } = conversation;
    const key = `${workspaceId}/${id}`;
    const { input, requestDigest } = submission;
    const run: ConversationRun = {
      id: input.id,
      conversationId: id,
      status: 'accepted',
      startedAt: new Date().toISOString(),
      finishedAt: null,
      errorCode: null,
      retrying: false,
    };
    record.requestDigest = requestDigest;
    record.snapshot = { ...record.snapshot, run, error: null };
    record.controller = new AbortController();
    record.execution = this.executor.run(record, conversation, submission, run, {
      signal: record.controller.signal,
      ask: (question, signal) => this.ask(record, question, signal),
      emit: run => this.subscriptions.emit(record, run),
      finish: () => {
        run.finishedAt = new Date().toISOString();
        record.execution = undefined;
        record.controller = undefined;
        run.retrying = false;
        this.receipts.remember(`${key}/${run.id}`, { run, requestDigest });
        this.executor.refreshHistory(record, conversation);
        const next = !record.removing && run.status === 'completed' ? record.queue.shift() : undefined;
        if (next) this.start(conversation, record, next);
        else {
          this.subscriptions.emit(record, run);
          this.subscriptions.release(key, record);
        }
      },
    });
    this.subscriptions.emit(record);
    void record.execution.catch((error) => {
      console.error('Pi cleanup failed', run.id, error);
      record.execution = undefined;
      record.snapshot = { ...record.snapshot, error: t('errors.historyRead') };
      this.subscriptions.emit(record, run);
      this.subscriptions.release(key, record);
    });
    return { ...run };
  }

  async compact(workspaceId: string, id: string, input: CompactConversation) {
    const key = `${workspaceId}/${id}`;
    this.requireSendable(key);
    const manager = openConversation(this.config.workspaceDir, workspaceId, id);
    const conversation = { workspaceId, id };
    const record = this.subscriptions.record(workspaceId, id, undefined, manager);
    record.controller = new AbortController();
    const { signal } = record.controller;
    record.snapshot = { ...record.snapshot, compacting: true };
    const execution = this.executor.compact(record, conversation, input, {
      signal,
      ask: (question, signal) => this.ask(record, question, signal),
      emit: () => this.subscriptions.emit(record),
      finish: () => {
        record.execution = undefined;
        record.controller = undefined;
        record.snapshot = { ...record.snapshot, compacting: false };
        this.subscriptions.emit(record);
        this.subscriptions.release(key, record);
      },
    });
    record.execution = execution;
    this.subscriptions.emit(record);
    return execution;
  }

  async remove(workspaceId: string, id: string) {
    const key = `${workspaceId}/${id}`;
    const record = this.subscriptions.get(key);
    if (record?.removing) throw new ApiError(404, 'not_found', t('errors.conversationMissing'));
    if (record) {
      record.removing = true;
      record.queue.length = 0;
      record.controller?.abort();
      for (const { finish } of record.questions.values()) finish(null);
      const agent = record.session?.agent;
      agent?.abortCompaction();
      await Promise.allSettled([agent?.abort(), record.execution]);
      record.session?.agent.dispose();
      record.listeners.clear();
    }
    let deleted;
    try {
      deleted = deleteConversation(this.config.workspaceDir, workspaceId, id);
    } catch (error) {
      if (record) {
        record.removing = false;
        this.subscriptions.emit(record);
        this.subscriptions.release(key, record);
      }
      throw error;
    }
    this.subscriptions.remove(workspaceId, id);
    this.receipts.deleteConversation(key);
    return deleted;
  }

  rename(workspaceId: string, id: string, name: string) {
    const record = this.subscriptions.get(`${workspaceId}/${id}`);
    if (record?.removing) throw new ApiError(404, 'not_found', t('errors.conversationMissing'));
    const manager = record?.manager;
    return this.subscriptions.changed(renameConversation(this.config.workspaceDir, workspaceId, id, name, manager));
  }

  async stop(workspaceId: string, id: string, runId: string, pending = false) {
    requireConversation(this.config.workspaceDir, workspaceId, id);
    return this.stopRun(workspaceId, id, runId, pending);
  }

  private async stopRun(workspaceId: string, id: string, runId: string, pending = false) {
    const key = `${workspaceId}/${id}`;
    const record = this.subscriptions.get(key);
    const run = record?.snapshot.run;
    const execution = record?.execution;
    if (record && run?.id === runId && execution && isRunning(run)) {
      record.controller?.abort();
      await record.session?.agent.abort();
      await execution;
      return this.receipts.get(`${key}/${runId}`)?.run ?? record.snapshot.run;
    }
    if (pending) {
      const receiptKey = `${key}/${runId}`;
      const receipt = this.receipts.get(receiptKey);
      if (receipt) return receipt.run;
      this.receipts.remember(receiptKey, null);
      this.removeQueued(workspaceId, id, runId);
      return null;
    }
    return run ?? this.subscriptions.lastRun(key);
  }
}
