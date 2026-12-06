'use client';

import '../conversations.css';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import type { ReadingContext } from '@/app/files/schema';
import { ModelSelector } from '@/app/models/components/ModelSelector';
import type { ConfiguredModel, ThinkingLevel } from '@/app/models/schema';
import { requestJson } from '@/shared/http/request-json';

import type { AssistantQuote, Conversation, SendMessage } from '../schema';
import type { SkillCommand } from '../skill-command';
import { ConversationComposer } from './composer/ConversationComposer';
import { ConversationMessages } from './ConversationMessages';
import { TaskProgressBar } from './TaskStatusBar';
import { useConversationStream } from './use-conversation-stream';
import type { ConversationDrafts } from './composer/use-conversation-drafts';
import type { useMessageDelivery, Delivery } from './use-message-delivery';

export const ConversationPanel = memo(function ConversationPanel(props: ConversationProps) {
  return <ActiveConversation key={props.conversation.id} {...props} />;
});

type ConversationProps = {
  workspaceId: string;
  fileRevision: number;
  recentFiles: string[];
  conversation: Conversation;
  delivery: ReturnType<typeof useMessageDelivery>;
  drafts: ConversationDrafts;
  skillCommands: SkillCommand[];
  onRunFinished: () => void;
  models: ConfiguredModel[];
  model: string;
  onModelChange: (id: string) => void;
  onClearReading: () => void;
  reading: ReadingContext | null;
  secondaryReading: ReadingContext | null;
  thinking?: ThinkingLevel;
  onThinkingChange: (level: ThinkingLevel) => void;
  onQuote: (quote: AssistantQuote) => Promise<void>;
  onOpenDocument: (target: ReadingContext) => void;
  onOpenBeside?: (target: ReadingContext) => void;
  onCreateConversation: () => void;
  onFilesChanged: (paths: string[]) => void;
};

function ActiveConversation({
  workspaceId, fileRevision, recentFiles,
  conversation,
  delivery,
  skillCommands,
  onRunFinished,
  models,
  model,
  onModelChange,
  drafts,
  onClearReading,
  reading, secondaryReading, thinking, onThinkingChange,
  onQuote,
  onOpenDocument, onOpenBeside, onCreateConversation,
  onFilesChanged,
}: ConversationProps) {
  const t = useTranslations();
  const [compactPending, setCompactPending] = useState(false);
  const [compactError, setCompactError] = useState('');
  const selectedModel = models.find(item => item.id === model);
  const url = `/api/workspaces/${workspaceId}/conversations/${conversation.id}`;
  const { snapshot, connected, error } = useConversationStream(url);
  const runId = snapshot?.run?.id;
  const finishedAt = snapshot?.run?.finishedAt;
  const previousRun = useRef<{ id: string; finished: boolean } | null>(null);
  useEffect(() => {
    if (!runId) return;
    // Queued runs can replace the previous run without a final snapshot for it.
    if (finishedAt || (previousRun.current && previousRun.current.id !== runId && !previousRun.current.finished)) onRunFinished();
    previousRun.current = { id: runId, finished: Boolean(finishedAt) };
  }, [runId, finishedAt, onRunFinished]);
  const { observe, stop, retry, dismiss } = delivery;
  const outgoing = delivery.byUrl[url];
  useEffect(() => {
    if (snapshot && outgoing?.length) observe(url, outgoing, snapshot);
  }, [snapshot, observe, outgoing, url]);
  const readingPath = reading?.path;
  const stopDelivery = useCallback((input: SendMessage) => stop(url, input), [stop, url]);
  const retryDelivery = useCallback((item: Delivery) => {
    if (item.missingReading && readingPath === item.input.reading?.path) onClearReading();
    retry(url, item);
  }, [readingPath, onClearReading, retry, url]);
  const dismissDelivery = useCallback((id: string) => dismiss(url, id), [dismiss, url]);
  const running = snapshot?.run?.status === 'accepted' || snapshot?.run?.status === 'running';
  const delivering = outgoing?.some(item => item.status === 'sending' || item.status === 'retrying' || item.status === 'stopping') ?? false;
  const compacting = compactPending || (snapshot?.compacting ?? false);
  const compactBusy = running || compacting || delivering || !!snapshot?.queue.length;
  const canCompact = Boolean(model && !compactBusy && snapshot?.messages.length);
  const isEmpty = Boolean(snapshot && !snapshot.messages.length && !outgoing?.length && !snapshot.queue.length && !running && !compacting);

  async function compact(instructions: string, onStart?: () => void) {
    if (!model || compactBusy) {
      setCompactError(t(!model ? 'models.none' : 'errors.conversationBusy'));
      return;
    }
    if (instructions.trim().length > 4000) {
      setCompactError(t('errors.compactInstructionsLength'));
      return;
    }
    setCompactPending(true);
    setCompactError('');
    onStart?.();
    try {
      await requestJson(`${url}/compact`, { method: 'POST', body: JSON.stringify({ model, instructions }) });
    } catch (error) {
      setCompactError((error as Error).message);
    } finally {
      setCompactPending(false);
    }
  }
  return (
    <>
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      <TaskProgressBar snapshot={snapshot} compacting={compacting} activity={conversation.activity} />
      <div className="conversation-stage" data-empty={isEmpty || undefined}>
      <div className="conversation-history">
        <ConversationMessages snapshot={snapshot} outgoing={outgoing} workspaceId={workspaceId}
          onStopDelivery={stopDelivery}
          onRetryDelivery={retryDelivery}
          onDismissDelivery={dismissDelivery}
          onOpenDocument={onOpenDocument} onOpenBeside={onOpenBeside} onQuote={onQuote} url={url}
          onCreateConversation={onCreateConversation} canCompact={canCompact} onCompact={() => void compact('')} />
      </div>
      <ConversationComposer
        url={url} workspaceId={workspaceId} fileRevision={fileRevision} recentFiles={recentFiles}
        onFilesChanged={onFilesChanged} onOpenDocument={onOpenDocument}
        contextUsage={snapshot?.contextUsage} compacting={compacting} canCompact={canCompact}
        onCompact={compact} compactError={compactError} onClearCompactError={() => setCompactError('')}
        skillCommands={skillCommands}
        model={model}
        thinkingLevel={thinking}
        run={snapshot?.run ?? null}
        queue={snapshot?.queue ?? []}
        drafts={drafts} conversationId={conversation.id} onClearReading={onClearReading}
        onOpenReading={() => { if (reading) onOpenDocument(reading); }}
        reading={reading}
        secondaryReading={secondaryReading}
        connected={connected}
        delivering={delivering}
        onSend={input => delivery.send(url, input)}
        supportsImages={selectedModel?.input.includes('image') ?? false}
        modelControl={<ModelSelector models={models} model={model} onModelChange={onModelChange} thinking={thinking}
          connected={connected} disabled={compacting}
          onThinkingChange={onThinkingChange} />}
      />
      </div>
    </>
  );
}
