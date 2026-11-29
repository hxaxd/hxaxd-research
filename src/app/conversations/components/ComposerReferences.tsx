import * as Popover from '@radix-ui/react-popover';
import { BookOpen, Columns2, Paperclip, X } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { ImageClip, ReadingContext } from '@/app/files/schema';
import type { ConversationQuote } from '../schema';
import { ImageAttachment } from './ImageAttachment';

export function ComposerReferences({ reading, secondaryReading, onOpenReading, onClearReading, quotes, onQuotesChange, clips, onClipsChange }: {
  reading: ReadingContext | null;
  secondaryReading: ReadingContext | null;
  onOpenReading: () => void;
  onClearReading: () => void;
  quotes: ConversationQuote[];
  onQuotesChange: (quotes: ConversationQuote[]) => void;
  clips: ImageClip[];
  onClipsChange: (clips: ImageClip[]) => void;
}) {
  const t = useTranslations();
  const count = quotes.length + clips.length;
  if (!reading && !secondaryReading && !count) return null;
  return (
    <div className="composer-context">
      {reading && (
        <div className="reading-context" title={reading.path} aria-label={t('files.current')}>
          <button type="button" className="reading-open" onClick={onOpenReading}>
            <BookOpen size={14} aria-hidden="true" />
            <span>{reading.path.split('/').pop()}</span>
            {reading.page && <small>{t('files.pageNumber', {value0: reading.page})}</small>}
          </button>
          <button type="button" className="icon-button" onClick={onClearReading} aria-label={t('files.closeCurrent')}><X size={14} /></button>
        </div>
      )}
      {secondaryReading && <div className="reading-context comparison-context" title={secondaryReading.path} aria-label={t('files.comparison')}>
        <span className="reading-open"><Columns2 size={14} aria-hidden="true" /><span>{secondaryReading.path.split('/').pop()}</span>
          {secondaryReading.page && <small>{t('files.pageNumber', { value0: secondaryReading.page })}</small>}</span>
      </div>}
      {count > 0 && <Popover.Root>
        <Popover.Trigger className="references-trigger" aria-label={t('conversations.pendingReferences', { count })}>
          <Paperclip size={14} aria-hidden="true" /><span key={count} className="reference-count">{count}</span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="composer-references menu-surface" side="top" align="end"
            sideOffset={6} collisionPadding={8} aria-label={t('conversations.pendingReferences', { count })}>
            {!!quotes.length && <div className="composer-quotes" aria-label={t('conversations.pendingQuotes')}>
              {quotes.map((quote, index) => <div className="quote-card" key={index}>
                <div><small>{'messageId' in quote ? t('conversations.assistant') : <>
                  {quote.path.split('/').pop()}{quote.page ? t('files.pageSuffix', {value0: quote.page}) : ''}{quote.mode === 'source' ? t('files.sourceSuffix') : ''}
                </>}</small>
                  <blockquote>{quote.text}</blockquote></div>
                <button className="icon-button" aria-label={t('conversations.removeQuote', {value0: index + 1})}
                  onClick={() => onQuotesChange(quotes.filter((_, i) => i !== index))}><X size={17} /></button>
              </div>)}
            </div>}
            {!!clips.length && (
              <div className="composer-clips" aria-label={t('conversations.pendingImages')}>
                {clips.map((clip, index) => (
                  <div className="composer-clip" key={index}>
                    <ImageAttachment src={`data:image/png;base64,${clip.data}`} label={`${clip.path.split('/').pop()}${clip.page ? t('files.pageSuffix', {value0: clip.page}) : ''}`} />
                    <button className="icon-button" aria-label={t('conversations.removeImage', {value0: index + 1})} onClick={() => onClipsChange(clips.filter((_, i) => i !== index))}><X size={17} /></button>
                  </div>
                ))}
              </div>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>}
    </div>
  );
}
