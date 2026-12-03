import * as Dialog from '@radix-ui/react-dialog';
import { useTranslations } from 'use-intl';

export function DeleteEntityDialog({ open, onOpenChange, title, name, pending, error, onConfirm }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  name: string;
  pending: boolean;
  error: string;
  onConfirm: () => void;
}) {
  const t = useTranslations('common');
  return <Dialog.Root open={open} onOpenChange={next => { if (!pending) onOpenChange(next); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content">
        <div className="dialog-heading"><Dialog.Title>{title}</Dialog.Title></div>
        <Dialog.Description>{name}</Dialog.Description>
        {error && <p className="error-message" role="alert">{error}</p>}
        <div className="dialog-actions">
          <Dialog.Close className="button secondary" disabled={pending}>{t('cancel')}</Dialog.Close>
          <button type="button" className="button secondary entity-delete" disabled={pending} onClick={onConfirm}>{t('deleteConfirm')}</button>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
