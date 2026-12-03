'use client';

import './ShortcutHelpDialog.css';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useRef } from 'react';
import { useTranslations } from 'use-intl';

import { isMacPlatform, shortcutGroups, shortcutLabel } from './workbench-shortcuts';

export function ShortcutHelpDialog({ onDismiss }: { onDismiss: () => void }) {
  const t = useTranslations('commands');
  const closeLabel = useTranslations('common')('close');
  const previousFocus = useRef<HTMLElement | null>(null);
  const mac = isMacPlatform();
  return <Dialog.Root open onOpenChange={open => { if (!open) onDismiss(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content shortcut-help" aria-describedby={undefined}
        onOpenAutoFocus={() => { previousFocus.current = document.activeElement as HTMLElement | null; }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          previousFocus.current?.focus({ preventScroll: true });
        }}>
        <div className="dialog-heading">
          <Dialog.Title>{t('shortcuts')}</Dialog.Title>
          <Dialog.Close className="icon-button" aria-label={closeLabel}><X size={16} aria-hidden="true" /></Dialog.Close>
        </div>
        <div className="shortcut-help-groups">
          {shortcutGroups.map(([group, bindings]) => <section key={group}>
            <h3>{t(group)}</h3>
            <dl>{[...new Set(bindings.map(([id]) => id))].map(id => <div key={id}>
              <dt>{t(id)}</dt><dd>{shortcutLabel(id, mac).map(chord => <kbd key={chord}>{chord}</kbd>)}</dd>
            </div>)}</dl>
          </section>)}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
