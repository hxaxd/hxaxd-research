import { Volume2, X } from 'lucide-react';
import { memo } from 'react';
import { useTranslations } from 'use-intl';

import type { ReadingContext } from '@/app/files/schema';
import { Markdown } from '@/shared/ui/Markdown';

import type { ChatMessage, SendMessage } from '../schema';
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
  message, components, streaming, onJumpToReply, onOpenDocument, canRead, audio,
  onReadAloud, onStopPlayback, onPlaybackError, delivery, deliveryError, onStopDelivery, onRetryDelivery, onDismissDelivery,
}: {
  message: ChatMessage;
  components: Parameters<typeof Markdown>[0]['components'];
  streaming: boolean;
  onJumpToReply: (id: string) => void;
  onOpenDocument: (target: ReadingContext) => void;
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
  const canCloseAudio = audio?.status === 'loading' || audio?.status === 'ready' || (audio?.status === 'failed' && !audio.retryText);
  const audioAction = t(canCloseAudio ? 'speech.closePlayback' : audio?.status === 'failed' ? 'speech.retryPlayback' : 'speech.readAloud');
  const replyId = message.role === 'assistant' && !message.id.startsWith('live:') ? message.id : undefined;
  return <article className={`chat-message ${message.role}`}
    aria-label={message.role === 'user' ? t('conversations.you') : t('conversations.assistant')}>
    {!!message.images?.length && <div className="message-images">{message.images.map((image, index) => (
      <ImageAttachment key={index} src={image.url} label={t('conversations.imageNumber', {value0: index + 1})} />
    ))}</div>}
    {!!message.attachments?.length && <div className="message-files" role="group" aria-label={t('conversations.attachments')}>
      {message.attachments.map(path => <FileAttachmentChip key={path} path={path} onOpenDocument={onOpenDocument} />)}
    </div>}
    {!!message.quotes?.length && <div className="message-quotes" aria-label={t('conversations.quotedText')}>
      {message.quotes.map((quote, index) => <button type="button" className="quote-card" key={index}
        onClick={() => 'messageId' in quote ? onJumpToReply(quote.messageId) : onOpenDocument(quote)}>
        <small>{'messageId' in quote ? t('conversations.assistant') : <>
          {quote.path}{quote.page ? t('files.pageSuffix', {value0: quote.page}) : ''}{quote.mode === 'source' ? t('files.sourceSuffix') : ''}
        </>}</small>
        <blockquote>{quote.text}</blockquote>
      </button>)}
    </div>}
    <div className="markdown" tabIndex={message.role === 'assistant' ? -1 : undefined} data-reply-id={replyId}>
      <Markdown components={components} streaming={streaming}>{message.text || '…'}</Markdown>
    </div>
    {canRead && replyId && !streaming && (
      <div className="message-playback">
        <button type="button" className="icon-button" aria-label={audioAction} title={audioAction}
          onClick={canCloseAudio ? onStopPlayback : () => void onReadAloud(replyId, audio?.status === 'failed' && audio.retryText ? audio.retryText : message.text)}>
          {canCloseAudio ? <X size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
        </button>
        {audio?.status === 'ready' && <audio controls autoPlay src={audio.url} aria-label={t('speech.readAloud')}
          onError={() => onPlaybackError(message.id)} />}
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
          <button type="button" className="text-action" onClick={() => onDismissDelivery(delivery.input.id)}>
            {t('conversations.dismissDelivery')}
          </button>
        </div>
      )}
    </div>}
  </article>;
});
