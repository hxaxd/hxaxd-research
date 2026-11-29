'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslations } from 'use-intl';

export function CreateEntityDialog({
  title,
  initialName = '',
  onSubmit,
  children,
  open: controlledOpen,
  onOpenChange,
}: {
  title: string;
  initialName?: string;
  onSubmit: (name: string) => Promise<void>;
  children?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const t = useTranslations();
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlledOpen ?? localOpen;
  const setOpen = onOpenChange ?? setLocalOpen;
  const [name, setName] = useState(initialName);
  const trimmedName = name.trim();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!busy) {
          setOpen(value);
          setError('');
          setName(initialName);
        }
      }}
    >
      {children && <Dialog.Trigger asChild>{children}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content" aria-describedby={undefined}>
          <div className="dialog-heading">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon-button" aria-label={t('common.close')}>
              <X size={18} />
            </Dialog.Close>
          </div>
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (busy || !trimmedName) return;
              setBusy(true);
              setError('');
              try {
                await onSubmit(trimmedName);
                setOpen(false);
              } catch (error) {
                setError((error as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="field-label" htmlFor="entity-name">
              {t('common.name')}
            </label>
            <input
              id="entity-name"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={160}
              placeholder={t('common.name')}
              disabled={busy}
            />
            {error && (
              <p role="alert" className="error-message">
                {error}
              </p>
            )}
            <div className="dialog-actions">
              <Dialog.Close className="button secondary" disabled={busy}>
                {t('common.cancel')}
              </Dialog.Close>
              <button
                className="button primary"
                disabled={busy || !trimmedName}
              >
                {busy ? t('common.saving') : t('common.save')}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
