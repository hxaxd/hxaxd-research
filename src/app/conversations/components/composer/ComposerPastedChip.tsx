import * as Popover from '@radix-ui/react-popover';
import { ClipboardPaste, X } from 'lucide-react';
import { useRef } from 'react';
import { useFormatter, useTranslations } from 'use-intl';

import type { PastedText } from './pasted-text';

export function ComposerPastedChip({ paste, onRemove, onExpand, canExpand }: {
  paste: PastedText;
  onRemove: () => void;
  onExpand: () => void;
  canExpand: boolean;
}) {
  const t = useTranslations('conversations');
  const format = useFormatter();
  const label = t('pastedText', { lines: paste.lines });
  const expanded = useRef(false);
  const remove = t('removePastedText');
  return <div className="composer-paste">
    <Popover.Root>
      <Popover.Trigger className="composer-paste-trigger" title={label}>
        <ClipboardPaste size={15} aria-hidden="true" /><span>{label}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="composer-paste-popover menu-surface" side="top" align="start" sideOffset={6}
          collisionPadding={8} aria-label={label} onCloseAutoFocus={event => { if (expanded.current) event.preventDefault(); }}>
          <div className="composer-paste-heading">
            <span>{t('pasteSize', { chars: format.number(paste.chars), lines: format.number(paste.lines) })}</span>
            <button type="button" className="menu-item" disabled={!canExpand}
              onClick={() => { expanded.current = true; onExpand(); }}>{t('expandPastedText')}</button>
          </div>
          <pre tabIndex={0} aria-label={label}>{paste.text}</pre>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
    <button type="button" className="icon-button" aria-label={remove} title={remove} onClick={onRemove}>
      <X size={14} aria-hidden="true" />
    </button>
  </div>;
}
