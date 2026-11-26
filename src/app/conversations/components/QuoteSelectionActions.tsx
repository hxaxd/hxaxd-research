'use client';

import './QuoteSelectionActions.css';

import { Quote, Volume2, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { maxQuoteLength } from '@/app/files/schema';

export function QuoteSelectionActions({ text, onAttach, onClear, onRead }: {
  text: string;
  onRead?: () => void;
  onAttach: () => Promise<void>;
  onClear: () => void;
}) {
  const t = useTranslations();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ text: string; message: string } | null>(null);
  if (failure && failure.text !== text) setFailure(null);
  const error = failure?.text === text ? failure.message : '';
  const tooLong = text.length > maxQuoteLength;

  return <div className="selection-actions" role="group" aria-label={t('files.selection')}>
    <span title={text} role={tooLong || error ? 'alert' : undefined}>{tooLong ? t('errors.quoteLength') : error || text}</span>
    <button type="button" className="button primary" disabled={busy || tooLong}
      onPointerDown={event => event.preventDefault()} onClick={async () => {
        setBusy(true);
        setFailure(null);
        try { await onAttach(); }
        catch (error) { setFailure({ text, message: (error as Error).message }); }
        finally { setBusy(false); }
      }}><Quote size={16} aria-hidden="true" />{busy ? t('files.attaching') : t('files.quote')}</button>
    {onRead && <button type="button" className="icon-button" aria-label={t('speech.readSelection')} title={t('speech.readSelection')}
      onPointerDown={event => event.preventDefault()} onClick={onRead}><Volume2 size={16} aria-hidden="true" /></button>}
    <button type="button" className="icon-button" aria-label={t('files.cancelQuote')}
      onPointerDown={event => event.preventDefault()} onClick={onClear}><X size={17} aria-hidden="true" /></button>
  </div>;
}
