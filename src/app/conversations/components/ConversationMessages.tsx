'use client';

import '../conversations.css';
import './ConversationMessages.css';

import { ChevronDown, MessageSquare, Minimize2, Plus } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { ContextMenu, ContextMenuItem } from '@/shared/ui/ContextMenu';
import { Markdown } from '@/shared/ui/Markdown';
import type { ReadingContext } from '@/app/files/schema';
import { resolveWorkspaceLink } from '@/app/files/workspace-link';

import type { AssistantQuote, ChatMessage, ConversationSnapshot, SendMessage } from '../schema';
import type { Delivery } from './use-message-delivery';
import { DeliverableCards, deliverablePaths } from './DeliverableCards';
import { ToolExecutionGroup } from './ToolExecutionGroup';
import { MessageArticle } from './MessageArticle';
import { QuestionMessage } from './QuestionMessage';
import { QuoteSelectionActions } from './QuoteSelectionActions';
import { useAssistantSelection } from './use-assistant-selection';
import { useMessagePlayback } from './use-message-playback';

export const ConversationMessages = memo(function ConversationMessages({
  snapshot, outgoing, workspaceId, onStopDelivery, onRetryDelivery, onDismissDelivery, onOpenDocument, onOpenBeside, onQuote, url,
  onCreateConversation, canCompact, onCompact,
}: {
  snapshot: ConversationSnapshot | null;
  outgoing?: Delivery[];
  workspaceId: string;
  onStopDelivery: (input: SendMessage) => void;
  onRetryDelivery: (item: Delivery) => void;
  onDismissDelivery: (id: string) => void;
  onOpenDocument: (target: ReadingContext) => void;
  onOpenBeside?: (target: ReadingContext) => void;
  onCreateConversation: () => void;
  canCompact: boolean;
  onCompact: () => void;
  onQuote: (quote: AssistantQuote) => Promise<void>;
  url: string;
}) {
  const t = useTranslations();
  const history = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  // Growing content can move the bottom without a user scroll.
  const followedTop = useRef(0);
  const { selection, clearQuote, attachQuote } = useAssistantSelection(history, onQuote);
  const [dismissedRun, setDismissedRun] = useState<string | null>(null);
  const { canRead, playback, readAloud, stopPlayback, failPlayback } = useMessagePlayback();
  const messages = snapshot?.messages ?? [];
  const pending = outgoing?.filter(({ input }) =>
    !messages.some(message => message.id === input.id) && !snapshot?.queue.some(message => message.id === input.id)) ?? [];
  const deliveries = new Map(pending.map(item => [item.input.id, item]));
  const blocks: (ChatMessage | ChatMessage[])[] = [];
  for (const message of messages) {
    if (message.role === 'assistant' && !message.text.trim()) continue;
    const previous = blocks.at(-1);
    if (message.role === 'tool' && !message.question) {
      if (Array.isArray(previous)) previous.push(message);
      else blocks.push([message]);
    } else blocks.push(message);
  }
  for (const { input } of pending) {
    blocks.push({
      id: input.id,
      role: 'user',
      text: input.text,
      quotes: input.quotes,
      attachments: input.attachments,
      images: input.clips?.map(({ data, mimeType }) => ({ url: `data:${mimeType ?? 'image/png'};base64,${data}` })),
    });
  }
  const seenArtifacts = new Set<string>();
  const status = snapshot?.run?.status;
  const runId = snapshot?.run?.id;
  const hasRunDelivery = runId !== undefined && deliveries.has(runId);
  const showRunNotice = runId !== dismissedRun && !hasRunDelivery;
  const running = status === 'accepted' || status === 'running';
  const last = messages.at(-1);
  const streamingId = running && last?.role === 'assistant' ? last.id : null;
  const components = useMemo<NonNullable<Parameters<typeof Markdown>[0]['components']>>(() => ({
    a: ({ href, children }) => {
      const target = href ? resolveWorkspaceLink(href, workspaceId, window.location.origin) : null;
      if (!target) return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
      const query = new URLSearchParams({ file: target.path });
      if (target.page !== undefined) query.set('page', String(target.page));
      if (target.mode) query.set('mode', target.mode);
      return <a href={`/workspaces/${workspaceId}?${query}`} title={target.path} onClick={event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onOpenDocument(target);
      }}>{children}</a>;
    },
  }), [workspaceId, onOpenDocument]);
  useLayoutEffect(() => {
    const list = history.current!;
    const follow = () => {
      if (!following.current) return;
      list.scrollTop = list.scrollHeight;
      followedTop.current = list.scrollTop;
    };
    const observer = new ResizeObserver(follow);
    observer.observe(list);
    observer.observe(content.current!);
    follow();
    return () => observer.disconnect();
  }, []);

  const jumpToReply = useCallback((messageId: string) => {
    const reply = history.current?.querySelector<HTMLElement>(`[data-reply-id="${CSS.escape(messageId)}"]`);
    if (!reply) return;
    following.current = false;
    const details = reply.closest<HTMLDetailsElement>('details.conversation-compaction');
    if (details) details.open = true;
    reply.focus({ preventScroll: true });
    reply.scrollIntoView({ block: 'center' });
  }, []);

  const dismissDelivery = useCallback((id: string) => {
    setDismissedRun(id);
    onDismissDelivery(id);
  }, [onDismissDelivery]);

  return <>
    <ContextMenu allowNativeSelection trigger={<div
      className="conversation-messages"
      ref={history}
      onScroll={(event) => {
        const el = event.currentTarget;
        if (el.scrollHeight - el.scrollTop - el.clientHeight <= 1) {
          following.current = true;
          followedTop.current = el.scrollTop;
        } else if (el.scrollTop < followedTop.current - 1) {
          following.current = false;
        }
      }}
    >
      <div ref={content} className="conversation-message-list">
      {!blocks.length && (
        <div className="chat-empty"><MessageSquare size={23} aria-hidden="true" /><span>{t('conversations.empty')}</span></div>
      )}
      {blocks.map((message) => {
        if (Array.isArray(message)) return <div className="workflow-tool-block" key={message[0].id}>
          <ToolExecutionGroup messages={message} />
          <DeliverableCards paths={deliverablePaths(message, seenArtifacts)} onOpenDocument={onOpenDocument} onOpenBeside={onOpenBeside} />
        </div>;
        if (message.role === 'user') seenArtifacts.clear();
        if (message.role === 'compaction') return <details key={message.id} className="conversation-compaction">
          <summary><span className="conversation-compaction-pill">
            <Minimize2 size={14} aria-hidden="true" />{t('conversations.compacted')}
            <ChevronDown className="conversation-compaction-chevron" size={14} aria-hidden="true" />
          </span></summary>
          <div className="markdown" tabIndex={-1} data-reply-id={message.id}><Markdown components={components}>{message.text}</Markdown></div>
        </details>;
        if (message.question) return <QuestionMessage key={message.id} question={message.question} url={url} />;
        const delivery = deliveries.get(message.id);
        const deliveryError = delivery?.error ??
          (delivery?.status === 'failed' && delivery.input.id === snapshot?.run?.id ? snapshot.error : null);
        return <MessageArticle key={message.id} message={message} components={components} streaming={message.id === streamingId}
          onJumpToReply={jumpToReply} onOpenDocument={onOpenDocument} onOpenBeside={onOpenBeside} onQuote={onQuote}
          canRead={canRead} audio={playback?.id === message.id ? playback : null}
          onReadAloud={readAloud} onStopPlayback={stopPlayback} onPlaybackError={failPlayback}
          delivery={delivery} deliveryError={deliveryError} onStopDelivery={onStopDelivery}
          onRetryDelivery={onRetryDelivery} onDismissDelivery={dismissDelivery} />;
        })}
      {showRunNotice && status === 'cancelled' && (
        <p className="run-notice">{t('conversations.cancelled')}</p>
      )}
      {showRunNotice && status === 'failed' && !snapshot?.error && (
        <p role="alert" className="error-message">
          {t('conversations.failed')}
        </p>
      )}
      {showRunNotice && snapshot?.error && (
        <p role="alert" className="error-message">
          {snapshot.error}
        </p>
      )}
      </div>
    </div>}>
      <ContextMenuItem onSelect={onCreateConversation}><Plus size={15} aria-hidden="true" />{t('conversations.create')}</ContextMenuItem>
      <ContextMenuItem disabled={!canCompact} onSelect={onCompact}>
        <Minimize2 size={15} aria-hidden="true" />{t('conversations.compactContext')}
      </ContextMenuItem>
    </ContextMenu>
    {selection && <QuoteSelectionActions text={selection.text}
      onRead={canRead ? () => { void readAloud(selection.messageId, selection.text); clearQuote(); } : undefined}
      onClear={clearQuote}
      onAttach={() => attachQuote(selection)} />}
  </>;
});
