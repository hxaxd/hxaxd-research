'use client';

import { useTranslations } from 'use-intl';

import * as Dialog from '@radix-ui/react-dialog';
import { FilePlus2, FolderPlus, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { requestJson } from '@/shared/http/request-json';

import type { ImportResult } from '../../schema';

export function ImportFilesDialog({
  workspaceId,
  open: controlledOpen,
  onOpenChange,
  onImported,
}: {
  workspaceId: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onImported: (result: ImportResult) => void;
}) {
  const t = useTranslations();
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlledOpen ?? localOpen;
  function setOpen(value: boolean) {
    if (controlledOpen === undefined) setLocalOpen(value);
    onOpenChange?.(value);
  }
  const [files, setFiles] = useState<File[]>([]);
  const [paper, setPaper] = useState(false);
  const hasPdf = files.some(file => /\.pdf$/i.test(file.name));
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const directory = useRef<HTMLInputElement>(null);
  function choose(list: FileList | null) {
    const next = Array.from(list ?? []);
    setFiles(next);
    setError('');
    setPaper(next.some(file => /\.pdf$/i.test(file.name)));
    setName(next[0]?.webkitRelativePath.split('/')[0] || (next.length > 1 ? t('files.materials') : ''));
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!busy) setOpen(value);
      }}
    >
      <Dialog.Trigger asChild>
        <button type="button" className="icon-button" aria-label={t('files.importMaterials')} title={t('files.importMaterials')}>
          <Upload size={15} aria-hidden="true" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content" aria-describedby={undefined}>
          <div className="dialog-heading">
            <Dialog.Title>{t('files.importMaterials')}</Dialog.Title>
            <Dialog.Close className="icon-button" aria-label={t('common.close')}>
              <X size={18} aria-hidden="true" />
            </Dialog.Close>
          </div>
          <input
            ref={picker}
            type="file"
            multiple
            className="visually-hidden"
            aria-label={t('files.selectFilesLabel')}
            onChange={(event) => choose(event.target.files)}
          />
          <input
            ref={directory}
            type="file"
            multiple
            className="visually-hidden"
            aria-label={t('files.selectDirectoryLabel')}
            {...{ webkitdirectory: '' }}
            onChange={(event) => choose(event.target.files)}
          />
          <div className="import-choices">
            <button
              type="button"
              className="button secondary"
              onClick={() => picker.current?.click()}
              disabled={busy}
            >
              <FilePlus2 size={17} aria-hidden="true" />
              {t('files.selectFiles')}
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => directory.current?.click()}
              disabled={busy}
            >
              <FolderPlus size={17} aria-hidden="true" />
              {t('files.selectDirectory')}
            </button>
          </div>
          {files.length > 0 && (
            <p className="import-summary">
              {t('files.selectedFiles', {count: files.length})} ·{' '}
              {(files.reduce((sum, file) => sum + file.size, 0) / 1024 / 1024).toFixed(1)} MiB
            </p>
          )}
          {(files.length > 1 || !!files[0]?.webkitRelativePath) && (
            <>
              <label className="field-label" htmlFor="import-name">
                {t('files.materialFolderName')}
              </label>
              <input
                id="import-name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                }}
                maxLength={160}
                disabled={busy}
              />
            </>
          )}
          {hasPdf && (
            <label className="import-paper">
              <input type="checkbox" checked={paper} disabled={busy} onChange={event => setPaper(event.target.checked)} />
              <span>
                <strong>{t('files.importAsPaper')}</strong>
                <small>{t('files.importAsPaperHint')}</small>
              </span>
            </label>
          )}
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <Dialog.Close className="button secondary" disabled={busy}>
              {t('common.cancel')}
            </Dialog.Close>
            <button
              type="button"
              className="button primary"
              disabled={busy || !files.length}
              onClick={async () => {
                setBusy(true);
                setError('');
                const form = new FormData();
                const folderName =
                  files.length > 1 || files[0]?.webkitRelativePath ? name.trim() : undefined;
                form.append('metadata', JSON.stringify({ target: '', folderName, paper: hasPdf && paper }));
                for (const file of files) {
                  const relative = file.webkitRelativePath
                    ? file.webkitRelativePath.split('/').slice(1).join('/')
                    : file.name;
                  form.append('files', file, relative);
                }
                try {
                  const result = await requestJson<ImportResult>(`/api/workspaces/${workspaceId}/imports`, {
                    method: 'POST',
                    body: form,
                  });
                  setFiles([]);
                  setOpen(false);
                  toast.success(t('files.imported', { count: result.files }), { description: result.path });
                  onImported(result);
                } catch (error) {
                  setError((error as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? t('files.importing') : t('common.import')}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
