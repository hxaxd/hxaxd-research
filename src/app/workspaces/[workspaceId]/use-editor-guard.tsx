'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import type { TextEditHandle } from '@/app/files/components/editor/TextEditor';
import type { EditorGroupId } from '@/app/files/editor-layout';

type Decision = { editors: [EditorGroupId, TextEditHandle][]; resolve: (proceed: boolean) => void };

export function useEditorGuard(onSaveBlocked: (group: EditorGroupId) => void) {
  const t = useTranslations();
  const handles = useRef<Partial<Record<EditorGroupId, TextEditHandle | null>>>({});
  const editRefs = useMemo(() => ({
    primary: (handle: TextEditHandle | null) => { handles.current.primary = handle; },
    secondary: (handle: TextEditHandle | null) => { handles.current.secondary = handle; },
  }), []);
  const pending = useRef<Decision | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [saving, setSaving] = useState(false);
  const allowLeave = useCallback((groups: EditorGroupId[]): boolean | Promise<boolean> => {
    if (pending.current) return false;
    const dirty: Decision['editors'] = [];
    for (const id of groups) {
      const handle = handles.current[id];
      if (handle?.dirty) dirty.push([id, handle]);
    }
    if (!dirty.length) return true;
    return new Promise<boolean>(resolve => {
      const next = { editors: dirty, resolve };
      pending.current = next;
      setDecision(next);
    });
  }, []);
  const guard = useCallback((groups: EditorGroupId[], action: () => void) => {
    const allowed = allowLeave(groups);
    if (allowed === true) action();
    else if (allowed !== false) void allowed.then(proceed => { if (proceed) action(); });
  }, [allowLeave]);

  function finish(proceed: boolean) {
    pending.current = null;
    setDecision(null);
    decision?.resolve(proceed);
  }
  return { editRefs, allowLeave, guard, dialog: <Dialog.Root open={!!decision} onOpenChange={open => {
    if (!open && !saving) finish(false);
  }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content" aria-describedby={undefined}>
        <div className="dialog-heading"><Dialog.Title>{t('files.unsavedChanges')}</Dialog.Title></div>
        <div className="dialog-actions editor-leave-actions">
          <Dialog.Close className="button secondary" disabled={saving}>{t('common.cancel')}</Dialog.Close>
          <button type="button" className="button secondary" disabled={saving} onClick={() => {
            decision?.editors.forEach(([, handle]) => handle.exit());
            finish(true);
          }}>{t('files.discardChanges')}</button>
          <button type="button" className="button primary" disabled={saving} onClick={async () => {
            if (!decision) return;
            setSaving(true);
            try {
              for (const [group, handle] of decision.editors) {
                if (!await handle.save()) {
                  onSaveBlocked(group);
                  finish(false);
                  return;
                }
              }
              decision.editors.forEach(([, handle]) => handle.exit());
              finish(true);
            } finally { setSaving(false); }
          }}>{t('common.save')}</button>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root> };
}
