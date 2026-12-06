import './ComposerNotice.css';

import { X } from 'lucide-react';
import { useTranslations } from 'use-intl';

export function ComposerNotice({ message, onClose, onSettings }: {
  message: string;
  onClose: () => void;
  onSettings?: () => void;
}) {
  const t = useTranslations();
  const close = t('common.close');
  return <div className="composer-notice">
    <span role="alert">{message}</span>
    {onSettings && <button type="button" className="text-action" onClick={onSettings}>{t('speech.settings')}</button>}
    <button type="button" className="icon-button" aria-label={close} title={close} onClick={onClose}><X size={16} aria-hidden="true" /></button>
  </div>;
}
