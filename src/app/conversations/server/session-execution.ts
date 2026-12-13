import 'server-only';

import type { AgentSession, AgentSessionEvent, SessionManager } from '@earendil-works/pi-coding-agent';

import type { AppConfig } from '@/app/config.mjs';
import type { ReaderController } from '@/app/reader/server/reader';
import { text as t } from '@/app/i18n/server.mjs';
import type { ModelProviders } from '@/app/models/server/providers';
import { readAssistantPrompt } from '@/app/settings/server/assistant-prompt';
import { ApiError, isApiError } from '@/shared/http/api-error';

import type { CompactConversation, ConversationRun, ConversationSnapshot, UserQuestion } from '../schema';
import { skillCommandPrefix } from '@/app/skills/commands';
import { readConversationHistory, submissionEntryType, webSearchEntryType } from './history';
import { mapNativeWebSearchEvent, mapPiEvent } from './pi-events';
import type { NativeWebSearchEvent } from './native-web-search';
import { createPiSession, readSessionPrompts, readWorkspaceAgentsFile } from './session';
import type { PendingSubmission } from './session-submissions';
import { activeSkills } from '@/app/skills/server/catalog';

export type SessionExecutionState = {
  manager: SessionManager;
  snapshot: ConversationSnapshot;
  session?: { agent: AgentSession; signature: string; onSearch?: (event: NativeWebSearchEvent) => void };
};

type ConversationKey = { workspaceId: string; id: string };
type ExecutionCallbacks = {
  signal: AbortSignal;
  ask: (question: UserQuestion, signal?: AbortSignal) => Promise<string | null>;
  emit: (run?: ConversationRun) => void;
  finish: () => void;
};

export function sessionUsage(session: AgentSession) {
  const usage = session.getContextUsage();
  return usage ? { ...usage, percent: usage.percent === null ? null : Math.min(100, usage.percent) } : null;
}

export class SessionExecution {
  constructor(
    private readonly config: AppConfig,
    private readonly providers: ModelProviders,
    private readonly reader: ReaderController,
  ) {}

  private updateCompaction(record: SessionExecutionState, session: AgentSession, event: AgentSessionEvent, workspaceId: string, id: string, signal: AbortSignal) {
    if (event.type === 'compaction_start') {
      record.snapshot = { ...record.snapshot, compacting: true };
      if (signal.aborted) session.abortCompaction();
    } else if (event.type === 'compaction_end') {
      record.snapshot = {
        ...record.snapshot, compacting: false, contextUsage: sessionUsage(session),
        ...(event.result && { messages: readConversationHistory(session.sessionManager, workspaceId, id) }),
      };
    }
  }

  private async sessionFor(record: SessionExecutionState, conversation: ConversationKey, input: Pick<PendingSubmission['input'], 'model' | 'thinkingLevel' | 'clips'>, { signal, ask }: ExecutionCallbacks) {
    const selection = await this.providers.resolve(input.model, signal);
    if (input.clips?.length && !selection.model.input.includes('image'))
      throw new ApiError(400, 'image_not_supported', t('models.noImages'));
    const prompts = readSessionPrompts(this.config.templateDir);
    const additionalPrompt = readAssistantPrompt(this.config.dataDir, this.config.templateDir);
    const agentsFile = readWorkspaceAgentsFile(this.config.workspaceDir, conversation.workspaceId);
    const agentsFiles = agentsFile ? [agentsFile] : [];
    const skills = activeSkills(this.config, conversation.workspaceId);
    const fingerprint = skills.map(({ entry, mtimeMs }) => [entry.id, entry.path, mtimeMs]);
    const sessionSignature = JSON.stringify([prompts, additionalPrompt, agentsFiles, fingerprint]);
    if (record.session?.signature !== sessionSignature) {
      const agent = await createPiSession(
        this.config, selection, conversation.workspaceId, conversation.id, this.reader,
        { prompts, additionalPrompt, agentsFiles, skills: skills.map(({ skill }) => skill) },
        ask,
        event => record.session?.onSearch?.(event),
        record.manager,
      );
      record.session?.agent.dispose();
      record.session = { agent, signature: sessionSignature };
    }
    const session = record.session.agent;
    signal.throwIfAborted();
    await session.setModel(selection.model);
    if (input.thinkingLevel) session.setThinkingLevel(input.thinkingLevel);
    signal.throwIfAborted();
    return session;
  }

  async run(record: SessionExecutionState, conversation: ConversationKey, { input, context, requestDigest }: PendingSubmission, run: ConversationRun, callbacks: ExecutionCallbacks) {
    const { workspaceId, id } = conversation;
    const { emit, finish, signal } = callbacks;
    let unsubscribe: (() => void) | undefined;
    try {
      const session = await this.sessionFor(record, conversation, input, callbacks);
      if (record.session) record.session.onSearch = event => {
        if (event.type === 'end') {
          session.sessionManager.appendCustomEntry(webSearchEntryType, {
            id: event.id, query: event.query, queries: event.queries, failed: Boolean(event.failed),
          });
        }
        record.snapshot = { ...record.snapshot, messages: mapNativeWebSearchEvent(event, record.snapshot.messages) };
        emit(run);
      };
      let liveId = '';
      let sequence = 0;
      unsubscribe = session.subscribe((event) => {
        this.updateCompaction(record, session, event, workspaceId, id, signal);
        if (event.type === 'auto_retry_start') run.retrying = true;
        if (event.type === 'auto_retry_end') run.retrying = false;
        if (event.type === 'message_start') {
          if (event.message.role === 'assistant') run.retrying = false;
          liveId = event.message.role === 'user' ? run.id : `live:${run.id}:${sequence++}`;
        }
        record.snapshot = {
          ...record.snapshot,
          messages: mapPiEvent(event, record.snapshot.messages, liveId, `/api/workspaces/${workspaceId}/conversations/${id}/images`, input.quotes, input.attachments),
          ...(event.type === 'message_end' && event.message.role === 'assistant' && { contextUsage: sessionUsage(session) }),
        };
        emit(run);
      });
      run.status = 'running';
      record.snapshot = { ...record.snapshot, contextUsage: sessionUsage(session) };
      emit(run);
      session.sessionManager.appendCustomEntry(submissionEntryType, { id: run.id, digest: requestDigest });
      if (context) await session.sendCustomMessage({
        customType: 'reading-context', content: context, display: false,
        details: { quotes: input.quotes ?? [], attachments: input.attachments ?? [] },
      });
      signal.throwIfAborted();
      await session.prompt(input.text, {
        expandPromptTemplates: input.text.startsWith(skillCommandPrefix),
        images: input.clips?.map(({ data, mimeType }) => ({ type: 'image', mimeType, data })),
      });
      const last = session.messages.findLast((message) => message.role === 'assistant');
      if (last?.stopReason === 'error')
        throw new ApiError(502, 'model_failed', last.errorMessage || t('errors.modelFailed'));
      run.status = signal.aborted ? 'cancelled' : 'completed';
    } catch (error) {
      run.status = signal.aborted ? 'cancelled' : 'failed';
      run.errorCode = signal.aborted
        ? null
        : isApiError(error)
          ? error.code
          : 'execution_failed';
      const message = signal.aborted ? null : error instanceof Error ? error.message : t('errors.conversationFailed');
      record.snapshot = { ...record.snapshot, error: message };
      if (!signal.aborted) console.error('Pi run failed', run.id, error);
    } finally {
      if (record.session) record.session.onSearch = undefined;
      unsubscribe?.();
      finish();
    }
  }

  refreshHistory(record: SessionExecutionState, { workspaceId, id }: ConversationKey) {
    record.snapshot = {
      ...record.snapshot,
      messages: readConversationHistory(record.manager, workspaceId, id),
      compacting: false,
      contextUsage: record.session ? sessionUsage(record.session.agent) : record.snapshot.contextUsage,
    };
  }

  async compact(record: SessionExecutionState, conversation: ConversationKey, input: CompactConversation, callbacks: ExecutionCallbacks) {
    const { workspaceId, id } = conversation;
    const { emit, finish, signal } = callbacks;
    let unsubscribe: (() => void) | undefined;
    try {
      const session = await this.sessionFor(record, conversation, input, callbacks);
      unsubscribe = session.subscribe(event => {
        if (event.type !== 'compaction_start' && event.type !== 'compaction_end') return;
        this.updateCompaction(record, session, event, workspaceId, id, signal);
        if (event.type === 'compaction_start') emit();
      });
      const { summary, tokensBefore, firstKeptEntryId } = await session.compact(input.instructions || undefined);
      return { summary, tokensBefore, firstKeptEntryId };
    } catch (error) {
      if (signal.aborted) throw new ApiError(409, 'compaction_cancelled', t('common.cancelled'));
      if (error instanceof Error && /^(Nothing to compact|Already compacted)/i.test(error.message))
        throw new ApiError(400, 'nothing_to_compact', t('errors.nothingToCompact'));
      throw error;
    } finally {
      if (record.session) record.session.onSearch = undefined;
      unsubscribe?.();
      finish();
    }
  }
}
