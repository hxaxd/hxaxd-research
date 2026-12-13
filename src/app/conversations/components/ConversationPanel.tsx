'use client';

import '../conversations.css';

import { MessageSquare } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import type { Editor } from '@/app/reader/use-editor';
import { ModelSelector } from '@/app/models/components/ModelSelector';
import type { useWorkspaceModels } from '@/app/models/use-workspace-models';
import { requestJson } from '@/shared/http/request-json';

import type { Conversation, SendMessage } from '../schema';
import type { SkillCommand } from '@/app/skills/commands';
import { ConversationComposer } from './composer/ConversationComposer';
import { ConversationMessages } from './ConversationMessages';
import { TaskActiveStrip, TaskProgressBar } from './TaskStatusBar';
import { useConversationStream } from './use-conversation-stream';
import { useWorkspaceSkillCommands } from '@/app/skills/use-skill-commands';
import type { WorkspaceConversations } from '../use-workspace-conversations';
import { isRunning } from '../task-status';
import type { Delivery } from './use-message-delivery';
import { TaskListView } from './TaskListView';

type ConversationProps = {
  workspaceId: string;
  fileRevision: number;
  chat: WorkspaceConversations;
  reader: Pick<Editor, 'reading' | 'secondaryReading' | 'openDocument' | 'openBeside' | 'clearReading' | 'recentFiles'>;
  selection: ReturnType<typeof useWorkspaceModels>;
  compact: boolean;
  onFilesChanged: (paths: string[]) => void;
};

export function ConversationPanel({ visible, initialSkillCommands, ...props }: ConversationProps & {
  visible: boolean;
  initialSkillCommands: SkillCommand[];
}) {
  const t = useTranslations('conversations');
  const { modelError, modelIssues } = props.selection;
  const { tasksOpen, conversations, conversationId, currentConversation, unreadIds, otherTasks,
    openTask, createConversation, stopConversation, renameConversation, deleteConversation } = props.chat;
  const skills = useWorkspaceSkillCommands(props.workspaceId, initialSkillCommands);
  return <>
    {tasksOpen ? <TaskListView tasks={conversations} activeId={conversationId} unread={unreadIds}
      onOpen={openTask} onStop={stopConversation}
      onRename={renameConversation} onDelete={deleteConversation} />
      : visible && <TaskActiveStrip tasks={otherTasks} unread={unreadIds} onOpen={openTask} />}
    <div className="conversation-workflow" hidden={tasksOpen}>
      {modelError && <p className="error-message" role="alert">{modelError}</p>}
      {modelIssues.map(issue => <p className="error-message" role="alert" key={issue.provider}>{issue.provider}：{issue.message}</p>)}
      {currentConversation
        ? <ActiveConversation key={currentConversation.id} conversation={currentConversation} {...props} {...skills} />
        : <div className="chat-empty">
          <MessageSquare size={23} aria-hidden="true" /><p>{t('none')}</p>
          <button type="button" className="button secondary" onClick={createConversation}>{t('create')}</button>
        </div>}
    </div>
  </>;
}

function ActiveConversation({
  workspaceId, fileRevision, chat, reader, selection, compact: compactLayout, onFilesChanged,
  conversation, skillCommands, refreshSkills,
}: ConversationProps & { conversation: Conversation } & ReturnType<typeof useWorkspaceSkillCommands>) {
  const t = useTranslations();
  const { model, models, thinking, selectModel, selectThinking } = selection;
  const { delivery, drafts, attachQuote, createConversation } = chat;
  const { reading, secondaryReading, recentFiles, openDocument, clearReading } = reader;
  const onOpenBeside = compactLayout ? undefined : reader.openBeside;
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
    if (finishedAt || (previousRun.current && previousRun.current.id !== runId && !previousRun.current.finished)) refreshSkills();
    previousRun.current = { id: runId, finished: Boolean(finishedAt) };
  }, [runId, finishedAt, refreshSkills]);
  const { observe, stop, retry, dismiss } = delivery;
  const outgoing = delivery.byUrl[url];
  useEffect(() => {
    if (snapshot && outgoing?.length) observe(url, outgoing, snapshot);
  }, [snapshot, observe, outgoing, url]);
  const readingPath = reading?.path;
  const stopDelivery = useCallback((input: SendMessage) => stop(url, input), [stop, url]);
  const retryDelivery = useCallback((item: Delivery) => {
    if (item.missingReading && readingPath === item.input.reading?.path) clearReading();
    retry(url, item);
  }, [readingPath, clearReading, retry, url]);
  const dismissDelivery = useCallback((id: string) => dismiss(url, id), [dismiss, url]);
  const running = isRunning(snapshot?.run);
  const delivering = outgoing?.some(item => item.status === 'sending' || item.status === 'retrying' || item.status === 'stopping') ?? false;
  const compacting = compactPending || (snapshot?.compacting ?? false);
  const last = snapshot?.messages.at(-1);
  const interrupted = !snapshot?.run && (last?.role === 'user' || last?.role === 'tool' || last?.pending);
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
          onOpenDocument={openDocument} onOpenBeside={onOpenBeside} onQuote={attachQuote} url={url}
          onCreateConversation={createConversation} canCompact={canCompact} onCompact={() => void compact('')} />
      </div>
      {interrupted && !compacting && <div className="conversation-interrupted">
        <span>{t('conversations.interrupted')}</span>
        <button type="button" className="button secondary" disabled={!connected || delivering || !model}
          onClick={() => delivery.send(url, { id: crypto.randomUUID(), model, thinkingLevel: thinking,
            text: t('conversations.resumeRun'), reading: null })}>
          {t('conversations.resumeRun')}
        </button>
      </div>}
      <ConversationComposer
        url={url} workspaceId={workspaceId} fileRevision={fileRevision} recentFiles={recentFiles}
        onFilesChanged={onFilesChanged} onOpenDocument={openDocument}
        contextUsage={snapshot?.contextUsage} compacting={compacting} canCompact={canCompact}
        onCompact={compact} compactError={compactError} onClearCompactError={() => setCompactError('')}
        skillCommands={skillCommands}
        model={model}
        thinkingLevel={thinking}
        run={snapshot?.run ?? null}
        queue={snapshot?.queue ?? []}
        drafts={drafts} conversationId={conversation.id} onClearReading={clearReading}
        onOpenReading={() => { if (reading) openDocument(reading); }}
        reading={reading}
        secondaryReading={secondaryReading}
        connected={connected}
        delivering={delivering}
        onSend={input => delivery.send(url, input)}
        supportsImages={selectedModel?.input.includes('image') ?? false}
        modelControl={<ModelSelector models={models} model={model} onModelChange={selectModel} thinking={thinking}
          connected={connected} disabled={compacting}
          onThinkingChange={selectThinking} />}
      />
      </div>
    </>
  );
}
