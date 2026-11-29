'use client';

import './TextEditor.css';

import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import { HttpError, requestJson } from '@/shared/http/request-json';
import type { SavedText, TextFile } from '../../schema';
import { ReaderToolbar } from './ReaderToolbar';

export type TextEditHandle = { dirty: boolean; save: () => Promise<boolean>; exit: () => void };

export function TextEditor({ url, initial, initialRevision, revision, editRef, onDirtyChange, onExit, onRequestExit }: {
  url: string;
  initial: TextFile;
  initialRevision: number;
  revision: number;
  editRef: Ref<TextEditHandle>;
  onDirtyChange: (dirty: boolean) => void;
  onExit: () => void;
  onRequestExit: () => void;
}) {
  const t = useTranslations();
  const [base, setBase] = useState({ text: initial.text, mtimeMs: initial.mtimeMs });
  const [draft, setDraft] = useState(initial.text);
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [checkedRevision, setCheckedRevision] = useState(initialRevision);
  const lastSavedMtimeMs = useRef<number | undefined>(undefined);
  const saving = useRef<Promise<boolean> | null>(null);
  const dirty = draft !== base.text;

  function applyFile(file: TextFile) {
    if (file.truncated) throw new Error(t('files.truncated'));
    setBase({ text: file.text, mtimeMs: file.mtimeMs });
    setDraft(file.text);
    setConflict(false);
    setError('');
  }

  const acceptRevision = useEffectEvent((file: TextFile) => {
    const own = lastSavedMtimeMs.current;
    if (own !== undefined && Math.abs(file.mtimeMs - own) <= 1) return;
    if (file.mtimeMs === base.mtimeMs && file.text === base.text && !file.truncated) return;
    if (dirty || file.truncated) setConflict(true);
    else applyFile(file);
  });
  useEffect(() => {
    if (busy || checkedRevision === revision) return;
    const controller = new AbortController();
    void requestJson<TextFile>(`${url}&format=text`, { signal: controller.signal, cache: 'no-store' })
      .then(file => { if (!controller.signal.aborted) acceptRevision(file); })
      .catch(() => { if (!controller.signal.aborted) setConflict(true); })
      .finally(() => { if (!controller.signal.aborted) setCheckedRevision(revision); });
    return () => controller.abort();
  }, [url, busy, revision, checkedRevision]);

  useEffect(() => {
    onDirtyChange(dirty);
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    window.addEventListener('beforeunload', warn);
    return () => {
      onDirtyChange(false);
      window.removeEventListener('beforeunload', warn);
    };
  }, [dirty, onDirtyChange]);

  function save(force = false): Promise<boolean> {
    if (saving.current) return saving.current;
    if (busy || (!force && conflict)) return Promise.resolve(false);
    if (!force && !dirty) return Promise.resolve(true);
    setBusy(true);
    setError('');
    const task = requestJson<SavedText>(url.split('?')[0], {
      method: 'PUT',
      body: JSON.stringify({ path: initial.path, text: draft, expectedMtimeMs: base.mtimeMs, ...(force && { force }) }),
    }).then(result => {
      lastSavedMtimeMs.current = result.mtimeMs;
      setBase({ text: draft, mtimeMs: result.mtimeMs });
      setConflict(false);
      toast.success(t('files.saved'));
      return true;
    }).catch((error: unknown) => {
      if (error instanceof HttpError && error.status === 409 && error.code === 'file_changed') setConflict(true);
      else setError((error as Error).message);
      return false;
    }).finally(() => {
      saving.current = null;
      setBusy(false);
    });
    saving.current = task;
    return task;
  }
  useImperativeHandle(editRef, () => ({ dirty, save, exit: onExit }));

  async function reload() {
    setBusy(true);
    setError('');
    try {
      applyFile(await requestJson<TextFile>(`${url}&format=text`, { cache: 'no-store' }));
      lastSavedMtimeMs.current = undefined;
      setCheckedRevision(revision);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="text-editor">
    <ReaderToolbar>
      <div className="text-editor-tools">
        <button type="button" className="button primary" disabled={!dirty || busy || conflict} onClick={() => void save()}>{t('common.save')}</button>
        <button type="button" className="button secondary" disabled={busy} onClick={onRequestExit}>{t('files.exitEdit')}</button>
      </div>
    </ReaderToolbar>
    {conflict && <div className="text-editor-conflict">
      <span role="status">{t('errors.fileChanged')}</span>
      <button type="button" className="button secondary" disabled={busy} onClick={() => void save(true)}>{t('files.overwriteSave')}</button>
      <button type="button" className="button secondary" disabled={busy} onClick={() => void reload()}>{t('files.reloadFromDisk')}</button>
    </div>}
    {error && <p className="error-message" role="alert">{error}</p>}
    <textarea aria-label={t('files.editText')} autoFocus value={draft} readOnly={busy} spellCheck={false}
      onChange={event => setDraft(event.target.value)} onKeyDown={event => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && !event.nativeEvent.isComposing) {
          event.preventDefault();
          void save();
        }
      }} />
  </div>;
}
