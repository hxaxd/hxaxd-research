'use client';

import '../conversations.css';
import './ConversationMessages.css';


import { useTranslations } from 'use-intl';

import { Volume2, X } from 'lucide-react';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { Markdown } from '@/shared/ui/Markdown';
import type { ReadingContext } from '@/app/files/schema';
import { resolveWorkspaceLink } from '@/app/files/workspace-link';
import { useSpeechSettings } from '@/app/models/use-speech-settings';
import { fitsSpeechLimit } from '@/app/speech/providers';
import { apiErrorSchema } from '@/shared/http/api-error';

import type { AssistantQuote, ChatMessage, ConversationSnapshot, SendMessage } from '../schema';
import type { Delivery } from './use-message-delivery';
import { ToolExecutionGroup } from './ToolExecutionMessage';
import { ImageAttachment } from './ImageAttachment';
import { QuestionMessage } from './QuestionMessage';
import { QuoteSelectionActions } from './QuoteSelectionActions';

const deliveryLabels = {
  sending: 'conversations.sending',
  retrying: 'conversations.connectionRetry',
  accepted: 'conversations.preparing',
  stopping: 'conversations.stoppingSend',
  stopped: 'conversations.sendStopped',
  failed: 'conversations.sendFailed',
} as const;

type Playback = { id: string } & (
  { status: 'loading' } | { status: 'ready'; url: string } | { status: 'failed'; message: string; retryText?: string }
);

export const ConversationMessages = memo(function ConversationMessages({
  snapshot, outgoing, workspaceId, onStopDelivery, onRetryDelivery, onDismissDelivery, onOpenDocument, onQuote, url,
}: {
  snapshot: ConversationSnapshot | null;
  outgoing?: Delivery[];
  workspaceId: string;
  onStopDelivery: (input: SendMessage) => void;
  onRetryDelivery: (item: Delivery) => void;
  onDismissDelivery: (id: string) => void;
  onOpenDocument: (target: ReadingContext) => void;
  onQuote: (quote: AssistantQuote) => Promise<void>;
  url: string;
}) {
  const t = useTranslations();
  const history = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  // Growing content can move the bottom without a user scroll.
  const followedTop = useRef(0);
  const [selection, setSelection] = useState<AssistantQuote | null>(null);
  const [dismissedRun, setDismissedRun] = useState<string | null>(null);
  const { settings: speech } = useSpeechSettings();
  const synthesis = speech?.synthesisProviders.find(provider => provider.providerId === speech.synthesisId);
  const [playback, setPlayback] = useState<Playback | null>(null);
  const playbackResources = useRef<{ request: AbortController; url?: string } | null>(null);
  const releasePlayback = useCallback(() => {
    const resources = playbackResources.current;
    if (!resources) return;
    resources.request.abort();
    if (resources.url) URL.revokeObjectURL(resources.url);
    playbackResources.current = null;
  }, []);
  useEffect(() => releasePlayback, [releasePlayback]);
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
      images: input.clips?.map(({ data }) => ({ url: `data:image/png;base64,${data}` })),
    });
  }
  const status = snapshot?.run?.status;
  const showRunNotice = snapshot?.run?.id !== dismissedRun && !pending.some(item => item.input.id === snapshot?.run?.id);
  const running = status === 'accepted' || status === 'running';
  const last = messages.at(-1);
  const streamingId = running && last?.role === 'assistant' ? last.id : null;
  const components = useMemo<NonNullable<Parameters<typeof Markdown>[0]['components']>>(() => ({
    a: ({ href, children }) => {
      const target = href ? resolveWorkspaceLink(href, workspaceId, window.location.origin) : null;
      return <a href={href} title={target?.path} target={target ? undefined : '_blank'}
        rel={target ? undefined : 'noopener noreferrer'}
        onClick={target ? event => { event.preventDefault(); onOpenDocument(target); } : undefined}>{children}</a>;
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
  useEffect(() => {
    function updateSelection() {
      const selected = document.getSelection();
      const text = selected?.toString().trim();
      const node = selected?.rangeCount ? selected.getRangeAt(0).commonAncestorContainer : null;
      const parent = node instanceof Element ? node : node?.parentElement;
      const reply = parent?.closest<HTMLElement>('[data-reply-id]');
      const messageId = reply?.dataset.replyId;
      setSelection(text && messageId && reply && history.current?.contains(reply) ? { text, messageId } : null);
    }
    document.addEventListener('selectionchange', updateSelection);
    document.addEventListener('pointerup', updateSelection);
    return () => {
      document.removeEventListener('selectionchange', updateSelection);
      document.removeEventListener('pointerup', updateSelection);
    };
  }, []);

  function jumpToReply(messageId: string) {
    const reply = history.current?.querySelector<HTMLElement>(`[data-reply-id="${CSS.escape(messageId)}"]`);
    if (!reply) return;
    following.current = false;
    reply.focus({ preventScroll: true });
    reply.scrollIntoView({ block: 'center' });
  }

  async function readAloud(id: string, text: string) {
    releasePlayback();
    if (!synthesis) return;
    if (!fitsSpeechLimit(text, synthesis.textLimit)) {
      setPlayback({ id, status: 'failed', message: t('speech.selectShorter') });
      return;
    }
    const request = new AbortController();
    const resources: NonNullable<typeof playbackResources.current> = { request };
    playbackResources.current = resources;
    setPlayback({ id, status: 'loading' });
    try {
      const response = await fetch('/api/speech/synthesis', {
        method: 'POST', signal: request.signal, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (!response.ok) {
        const error = apiErrorSchema.safeParse(await response.json().catch(() => null));
        request.signal.throwIfAborted();
        setPlayback({ id, status: 'failed', message: error.success ? error.data.error.message : t('errors.speechResponse'),
          retryText: response.status >= 500 || [408, 429].includes(response.status) ? text : undefined });
        return;
      }
      const audio = await response.blob();
      request.signal.throwIfAborted();
      resources.url = URL.createObjectURL(audio);
      setPlayback({ id, status: 'ready', url: resources.url });
    } catch (error) {
      if (!request.signal.aborted) setPlayback({ id, status: 'failed', message: (error as Error).message, retryText: text });
    }
  }

  return <>
    <div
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
        <p className="chat-empty">{t('conversations.empty')}</p>
      )}
      {blocks.map((message) => {
        if (Array.isArray(message)) return <ToolExecutionGroup key={message[0].id} messages={message} />;
        if (message.question) return <QuestionMessage key={message.id} question={message.question} url={url} />;
        const delivery = deliveries.get(message.id);
        const deliveryError = delivery?.error ??
          (delivery?.status === 'failed' && delivery.input.id === snapshot?.run?.id ? snapshot.error : null);
        const audio = playback?.id === message.id ? playback : null;
        const canCloseAudio = audio?.status === 'loading' || audio?.status === 'ready' || (audio?.status === 'failed' && !audio.retryText);
        const audioAction = t(canCloseAudio ? 'speech.closePlayback' : audio?.status === 'failed' ? 'speech.retryPlayback' : 'speech.readAloud');
        const replyId = message.role === 'assistant' && !message.id.startsWith('live:') ? message.id : undefined;
        return (
            <article className={`chat-message ${message.role}`} key={message.id}
              aria-label={message.role === 'user' ? t('conversations.you') : t('conversations.assistant')}>
              {!!message.images?.length && <div className="message-images">{message.images.map((image, index) => (
                <ImageAttachment key={index} src={image.url} label={t('conversations.imageNumber', {value0: index + 1})} />
              ))}</div>}
              {!!message.quotes?.length && <div className="message-quotes" aria-label={t('conversations.quotedText')}>
                {message.quotes.map((quote, index) => <button type="button" className="quote-card" key={index}
                  onClick={() => 'messageId' in quote ? jumpToReply(quote.messageId) : onOpenDocument(quote)}>
                  <small>{'messageId' in quote ? t('conversations.assistant') : <>
                    {quote.path}{quote.page ? t('files.pageSuffix', {value0: quote.page}) : ''}{quote.mode === 'source' ? t('files.sourceSuffix') : ''}
                  </>}</small>
                  <blockquote>{quote.text}</blockquote>
                </button>)}
              </div>}
              <div className="markdown" tabIndex={message.role === 'assistant' ? -1 : undefined}
                data-reply-id={replyId}>
                <Markdown
                  components={components}
                  streaming={message.role === 'assistant' && message.id === streamingId}
                >{message.text || '…'}</Markdown>
              </div>
              {synthesis && replyId && replyId !== streamingId && (
                <div className="message-playback">
                  <button type="button" className="icon-button" aria-label={audioAction} title={audioAction}
                    onClick={canCloseAudio ? () => { releasePlayback(); setPlayback(null); } : () => void readAloud(replyId, audio?.status === 'failed' && audio.retryText ? audio.retryText : message.text)}>
                    {canCloseAudio ? <X size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
                  </button>
                  {audio?.status === 'ready' && <audio controls autoPlay src={audio.url} aria-label={t('speech.readAloud')}
                    onError={() => {
                      releasePlayback();
                      setPlayback({ id: message.id, status: 'failed', message: t('errors.playbackFailed') });
                    }} />}
                  {audio?.status === 'failed' && <span role="alert" className="error-message">{audio.message}</span>}
                  {audio?.status === 'loading' && <span role="status">{t('speech.synthesizing')}</span>}
                </div>
              )}
              {delivery && <div className="message-delivery">
                <span role={delivery.status === 'failed' ? 'alert' : 'status'}>
                  {t(deliveryLabels[delivery.status])}{deliveryError ? ` · ${deliveryError}` : ''}
                </span>
                {(delivery.status === 'sending' || delivery.status === 'retrying' || delivery.status === 'accepted') &&
                  <button type="button" className="text-action" onClick={() => onStopDelivery(delivery.input)}>
                    {t('common.stop')}
                  </button>}
                {(delivery.status === 'failed' || delivery.status === 'stopped') && (
                  <div className="message-delivery-actions">
                    <button type="button" className="text-action" onClick={() => onRetryDelivery(delivery)}>
                      {t(delivery.missingReading ? 'conversations.retryWithoutReading' : 'conversations.resendMessage')}
                    </button>
                    <button type="button" className="text-action" onClick={() => {
                      if (snapshot?.run?.id === delivery.input.id) setDismissedRun(delivery.input.id);
                      onDismissDelivery(delivery.input.id);
                    }}>
                      {t('conversations.dismissDelivery')}
                    </button>
                  </div>
                )}
              </div>}
            </article>
          );
        })}
      {running && !pending.some(item => item.input.id === snapshot?.run?.id) && (
        <div className="run-status" role="status">
          <span className="status-dot running" />
          {snapshot?.run?.retrying ? t('conversations.modelConnectionRetry')
            : messages.some(message => message.question && message.question.answer === undefined)
              ? t('conversations.waitingAnswer')
              : status === 'accepted' ? t('conversations.preparing') : t('conversations.responding')}
        </div>
      )}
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
    </div>
    {selection && <QuoteSelectionActions key={selection.text} text={selection.text}
      onRead={synthesis ? () => { void readAloud(selection.messageId, selection.text); setSelection(null); } : undefined}
      onClear={() => setSelection(null)}
      onAttach={async () => { await onQuote(selection); document.getSelection()?.removeAllRanges(); setSelection(null); }} />}
  </>;
});
