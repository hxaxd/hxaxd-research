import { Check, Copy, Quote, Volume2, X } from 'lucide-react';
import { memo, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type { ReadingContext } from '@/app/files/schema';
import { ContextMenu, ContextMenuItem, copyToClipboard } from '@/shared/ui/ContextMenu';
import { Markdown } from '@/shared/ui/Markdown';

import type { AssistantQuote, ChatMessage, SendMessage } from '../schema';
import { DocumentContextMenu } from './DocumentContextMenu';
import { FileAttachmentChip } from './FileAttachmentChip';
import { ImageAttachment } from './ImageAttachment';
import type { Playback } from './use-message-playback';
import type { Delivery } from './use-message-delivery';

const deliveryLabels = {
  sending: 'conversations.sending',
  retrying: 'conversations.connectionRetry',
  accepted: 'conversations.preparing',
  stopping: 'conversations.stoppingSend',
  stopped: 'conversations.sendStopped',
  failed: 'conversations.sendFailed',
} as const;

export const MessageArticle = memo(function MessageArticle({
  message, components, streaming, onJumpToReply, onOpenDocument, onOpenBeside, onQuote, canRead, audio,
  onReadAloud, onStopPlayback, onPlaybackError, delivery, deliveryError, onStopDelivery, onRetryDelivery, onDismissDelivery,
}: {
  message: ChatMessage;
  components: Parameters<typeof Markdown>[0]['components'];
  streaming: boolean;
  onJumpToReply: (id: string) => void;
  onOpenDocument: (target: ReadingContext) => void;
  onOpenBeside?: (target: ReadingContext) => void;
  onQuote: (quote: AssistantQuote) => Promise<void>;
  canRead: boolean;
  audio: Playback | null;
  onReadAloud: (id: string, text: string) => Promise<void>;
  onStopPlayback: () => void;
  onPlaybackError: (id: string) => void;
  delivery?: Delivery;
  deliveryError?: string | null;
  onStopDelivery: (input: SendMessage) => void;
  onRetryDelivery: (item: Delivery) => void;
  onDismissDelivery: (id: string) => void;
}) {
  const t = useTranslations();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1200);
    return () => clearTimeout(timer);
  }, [copied]);
  const canCloseAudio = audio?.status === 'loading' || audio?.status === 'ready' || (audio?.status === 'failed' && !audio.retryText);
  const audioAction = t(canCloseAudio ? 'speech.closePlayback' : audio?.status === 'failed' ? 'speech.retryPlayback' : 'speech.readAloud');
  const replyId = message.role === 'assistant' && !message.id.startsWith('live:') ? message.id : undefined;
  const play = () => {
    if (!replyId) return;
    if (canCloseAudio) onStopPlayback();
    else void onReadAloud(replyId, audio?.status === 'failed' && audio.retryText ? audio.retryText : message.text);
  };
  const AudioIcon = canCloseAudio ? X : Volume2;
  const CopyIcon = copied ? Check : Copy;
  const quote = () => {
    if (replyId) void onQuote({ messageId: replyId, text: message.text }).catch(error => toast.error((error as Error).message));
  };
  async function copy() {
    try { await navigator.clipboard.writeText(message.text); setCopied(true); }
    catch { toast.error(t('common.copyFailed')); }
  }
  return <ContextMenu allowNativeSelection onCloseAutoFocus={event => event.preventDefault()} trigger={<article className={`chat-message ${message.role}`}
    aria-label={message.role === 'user' ? t('conversations.you') : t('conversations.assistant')}>
    {!!message.images?.length && <div className="message-images">{message.images.map((image, index) => (
      <ImageAttachment key={index} src={image.url} label={t('conversations.imageNumber', {value0: index + 1})} />
    ))}</div>}
    {!!message.attachments?.length && <div className="message-files" role="group" aria-label={t('conversations.attachments')}>
      {message.attachments.map(path => <FileAttachmentChip key={path} path={path} onOpenDocument={onOpenDocument} onOpenBeside={onOpenBeside} />)}
    </div>}
    {!!message.quotes?.length && <div className="message-quotes" aria-label={t('conversations.quotedText')}>
      {message.quotes.map((quote, index) => {
        const card = <button type="button" className="quote-card" key={index}
          onClick={() => 'messageId' in quote ? onJumpToReply(quote.messageId) : onOpenDocument(quote)}>
          <small>{'messageId' in quote ? t('conversations.assistant') : <>
            {quote.path}{quote.page ? t('files.pageSuffix', {value0: quote.page}) : ''}{quote.mode === 'source' ? t('files.sourceSuffix') : ''}
          </>}</small>
          <blockquote>{quote.text}</blockquote>
        </button>;
        return 'path' in quote ? <DocumentContextMenu key={index} trigger={card} target={quote}
          onOpenDocument={onOpenDocument} onOpenBeside={onOpenBeside} /> : card;
      })}
    </div>}
    <div className="markdown" tabIndex={message.role === 'assistant' ? -1 : undefined} data-reply-id={replyId}>
      <Markdown components={components} streaming={streaming}>{message.text || '…'}</Markdown>
    </div>
    <div className="message-actions" data-audio={!!audio}>
      <button type="button" className="icon-button" disabled={!message.text} aria-label={t(copied ? 'common.copied' : 'conversations.copyShort')}
        title={t(copied ? 'common.copied' : 'conversations.copyShort')} onClick={() => void copy()}><CopyIcon size={15} aria-hidden="true" /></button>
      {replyId && !streaming && <>
        <button type="button" className="icon-button" aria-label={t('conversations.quoteReply')} title={t('conversations.quoteReply')} onClick={quote}>
          <Quote size={15} aria-hidden="true" />
        </button>
        {canRead && <button type="button" className="icon-button" aria-label={audioAction} title={audioAction} onClick={play}>
          <AudioIcon size={16} aria-hidden="true" />
        </button>}
      </>}
    </div>
    {audio && <div className="message-playback">
        {audio?.status === 'ready' && <audio controls autoPlay src={audio.url} aria-label={t('speech.readAloud')}
          onError={() => onPlaybackError(message.id)} />}
        {audio?.status === 'failed' && <span role="alert" className="error-message">{audio.message}</span>}
        {audio?.status === 'loading' && <span role="status">{t('speech.synthesizing')}</span>}
      </div>}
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
          <button type="button" className="text-action" onClick={() => onDismissDelivery(delivery.input.id)}>
            {t('conversations.dismissDelivery')}
          </button>
        </div>
      )}
    </div>}
  </article>}>
    <ContextMenuItem disabled={!message.text} onSelect={() => void copyToClipboard(message.text, t('common.copied'), t('common.copyFailed'))}>
      <Copy size={15} aria-hidden="true" />{t('conversations.copyMessage')}
    </ContextMenuItem>
    {replyId && !streaming && <>
      <ContextMenuItem onSelect={quote}>
        <Quote size={15} aria-hidden="true" />{t('conversations.quoteReply')}
      </ContextMenuItem>
      {canRead && <ContextMenuItem onSelect={play}><AudioIcon size={15} aria-hidden="true" />{audioAction}</ContextMenuItem>}
    </>}
  </ContextMenu>;
});
