'use client';

import './FileActionDialogs.css';

import * as Dialog from '@radix-ui/react-dialog';
import { useId, useState } from 'react';
import { useTranslations } from 'use-intl';

import { requestJson } from '@/shared/http/request-json';

export type FileAction = { kind: 'file' | 'directory'; parent?: string } | { kind: 'move'; path: string } | { kind: 'delete'; path: string };

export function FileActionDialogs({ workspaceId, action, onClose, onChanged, onOpenFile, onMove, onDelete }: {
  workspaceId: string;
  action: FileAction;
  onClose: () => void;
  onChanged: (paths: string[]) => void;
  onOpenFile: (path: string) => void;
  onMove: (from: string, to: string) => Promise<boolean>;
  onDelete: (path: string) => Promise<boolean>;
}) {
  const t = useTranslations();
  const id = useId();
  const [value, setValue] = useState(action.kind === 'move' ? action.path : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const root = `/api/workspaces/${workspaceId}`;
  const deleting = action.kind === 'delete';
  const creating = action.kind === 'file' || action.kind === 'directory';
  const title = t(action.kind === 'file' ? 'files.createFile' : action.kind === 'directory' ? 'files.createFolder'
    : deleting ? 'files.deleteConfirm' : 'files.moveTo');
  const trimmed = value.trim();
  async function submit() {
    setBusy(true);
    setError('');
    try {
      if (action.kind === 'move') {
        if (!await onMove(action.path, trimmed)) return;
      } else if (action.kind === 'delete') {
        if (!await onDelete(action.path)) return;
      } else {
        const path = action.parent ? `${action.parent}/${trimmed}` : trimmed;
        const result = await requestJson<{ path: string }>(`${root}/files`, {
          method: 'POST', body: JSON.stringify({ path, kind: action.kind }),
        });
        onChanged([result.path]);
        if (action.kind === 'file') onOpenFile(result.path);
      }
      onClose();
    } catch (error) {
      setError((error as Error).message);
    } finally { setBusy(false); }
  }

  return <Dialog.Root open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content" aria-describedby={deleting ? `${id}-path` : undefined}>
        <div className="dialog-heading"><Dialog.Title>{title}</Dialog.Title></div>
        <form onSubmit={event => { event.preventDefault(); if (!busy && (deleting || trimmed)) void submit(); }}>
          {deleting ? <Dialog.Description id={`${id}-path`} className="file-action-path">{action.path}</Dialog.Description>
            : <>
              <label className="field-label" htmlFor={id}>{t(creating ? 'common.name' : 'files.relativePath')}</label>
              <input id={id} autoFocus value={value} maxLength={2048} disabled={busy}
                onChange={event => setValue(event.target.value)} />
            </>}
          {error && <p role="alert" className="error-message">{error}</p>}
          <div className="dialog-actions">
            <Dialog.Close className="button secondary" disabled={busy}>{t('common.cancel')}</Dialog.Close>
            <button className={deleting ? 'button secondary file-action-danger' : 'button primary'} disabled={busy || (!deleting && !trimmed)}>
              {t(deleting ? 'files.delete' : 'common.save')}
            </button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
