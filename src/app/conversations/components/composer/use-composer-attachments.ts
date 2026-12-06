import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type RefObject } from 'react';
import { useTranslations } from 'use-intl';

import { imageClipMimeTypeSchema, maxFileAttachments, maxImageClipBytes, maxImageClips, type ImportResult } from '@/app/files/schema';
import { materialDocument, workspaceDrag } from '@/app/files/workspace-drag';
import { requestJson } from '@/shared/http/request-json';

import { attachWorkspaceFile } from './attach-workspace-file';
import { foldPastedText, maxPastes } from './pasted-text';
import type { ConversationDrafts } from './use-conversation-drafts';

export type PendingUpload = { id: string; name: string; controller: AbortController };
type DropKind = 'files' | 'material' | null;

function readImage(file: File, signal: AbortSignal) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    const abort = () => reader.abort();
    signal.addEventListener('abort', abort, { once: true });
    reader.onloadend = () => signal.removeEventListener('abort', abort);
    reader.onload = () => resolve((reader.result as string).split(',', 2)[1]);
    reader.onerror = () => reject(reader.error);
    reader.onabort = () => reject(signal.reason);
    reader.readAsDataURL(file);
  });
}

export function useComposerAttachments({ area, textarea, workspaceId, conversationId, drafts, onFilesChanged }: {
  area: RefObject<HTMLDivElement | null>;
  textarea: RefObject<HTMLTextAreaElement | null>;
  workspaceId: string;
  conversationId: string;
  drafts: ConversationDrafts;
  onFilesChanged: (paths: string[]) => void;
}) {
  const t = useTranslations('errors');
  const uploads = useRef(new Map<string, PendingUpload>());
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [dropKind, setDropKind] = useState<DropKind>(null);
  const [error, setError] = useState('');
  const clearError = () => setError('');
  useEffect(() => {
    const pending = uploads.current;
    return () => {
      for (const upload of pending.values()) upload.controller.abort();
      pending.clear();
    };
  }, []);

  const removeUpload = useCallback((id: string) => {
    if (uploads.current.delete(id)) setPendingUploads([...uploads.current.values()]);
  }, []);

  const addFiles = useCallback((files: File[]) => {
    if (!files.length) return;
    setError('');
    const incoming = files.map(file => ({ id: crypto.randomUUID(), name: file.name, controller: new AbortController() }));
    for (const upload of incoming) uploads.current.set(upload.id, upload);
    setPendingUploads([...uploads.current.values()]);
    incoming.forEach(async ({ id, controller: { signal } }, index) => {
      const file = files[index];
      try {
        const mime = imageClipMimeTypeSchema.safeParse(file.type);
        if (mime.success) {
          const checkCount = (count: number) => {
            if (count >= maxImageClips) throw new Error(t('imageCount', { value0: maxImageClips }));
          };
          checkCount(drafts.get(conversationId).clips.length);
          if (file.size > maxImageClipBytes || !file.size) throw new Error(t('attachmentImageSize'));
          const data = await readImage(file, signal);
          signal.throwIfAborted();
          drafts.update(conversationId, draft => {
            checkCount(draft.clips.length);
            return { ...draft, clips: [...draft.clips, { name: file.name.trim().slice(0, 260) || 'image.png', mimeType: mime.data, data }] };
          });
        } else {
          if (drafts.get(conversationId).attachments.length >= maxFileAttachments)
            throw new Error(t('attachmentCount', { value0: maxFileAttachments }));
          const form = new FormData();
          form.append('metadata', JSON.stringify({ target: 'inbox', paper: false }));
          form.append('files', file);
          const { path } = await requestJson<ImportResult>(`/api/workspaces/${workspaceId}/imports`, {
            method: 'POST', body: form, signal,
          });
          signal.throwIfAborted();
          onFilesChanged([path]);
          if (!attachWorkspaceFile(drafts, conversationId, path)) throw new Error(t('attachmentCount', { value0: maxFileAttachments }));
        }
      } catch (error) {
        if (!signal.aborted) setError(error instanceof Error ? error.message : t('attachmentRead'));
      } finally {
        if (!signal.aborted) removeUpload(id);
      }
    });
  }, [workspaceId, conversationId, drafts, onFilesChanged, t, removeUpload]);

  function cancelUpload(id: string) {
    uploads.current.get(id)?.controller.abort();
    removeUpload(id);
  }

  const attachMaterial = useCallback((path: string) => {
    if (!attachWorkspaceFile(drafts, conversationId, path)) setError(t('attachmentCount', { value0: maxFileAttachments }));
    else setError('');
  }, [drafts, conversationId, t]);

  useEffect(() => {
    const composer = area.current;
    const panel = composer?.closest<HTMLElement>('.conversation-panel');
    if (!panel || !composer) return;
    const target = composer;
    function existingPath(event: DragEvent, dropping = false) {
      if (!event.dataTransfer || !(event.target instanceof Node) || !target.contains(event.target)) return null;
      const drag = workspaceDrag(event.dataTransfer, dropping);
      return drag?.type === 'material' ? materialDocument(drag.item) : null;
    }
    const reset = () => setDropKind(null);
    const over = (event: DragEvent) => {
      const kind = event.dataTransfer?.types.includes('Files') ? 'files' : existingPath(event) ? 'material' : null;
      if (kind && event.dataTransfer) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
      }
      setDropKind(kind);
    };
    const leave = (event: DragEvent) => {
      if (!(event.relatedTarget instanceof Node) || !panel.contains(event.relatedTarget)) reset();
    };
    const leaveComposer = (event: DragEvent) => {
      if (!(event.relatedTarget instanceof Node) || !target.contains(event.relatedTarget)) {
        setDropKind(kind => kind === 'material' ? null : kind);
      }
    };
    const drop = (event: DragEvent) => {
      const path = existingPath(event, true);
      if (path) {
        event.preventDefault();
        attachMaterial(path);
        target.scrollIntoView({ block: 'nearest' });
        textarea.current?.focus({ preventScroll: true });
      } else if (event.dataTransfer?.types.includes('Files')) {
        event.preventDefault();
        addFiles(Array.from(event.dataTransfer.files));
      }
      reset();
    };
    panel.addEventListener('dragenter', over);
    panel.addEventListener('dragover', over);
    panel.addEventListener('dragleave', leave);
    panel.addEventListener('drop', drop);
    target.addEventListener('dragleave', leaveComposer);
    window.addEventListener('drop', reset);
    window.addEventListener('dragend', reset);
    return () => {
      panel.removeEventListener('dragenter', over);
      panel.removeEventListener('dragover', over);
      panel.removeEventListener('dragleave', leave);
      panel.removeEventListener('drop', drop);
      target.removeEventListener('dragleave', leaveComposer);
      window.removeEventListener('drop', reset);
      window.removeEventListener('dragend', reset);
    };
  }, [addFiles, area, textarea, attachMaterial]);

  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const clipboard = event.clipboardData;
    const files = Array.from(clipboard.files);
    if (!files.length) for (const item of clipboard.items) {
      if (item.kind !== 'file') continue;
      const file = item.getAsFile();
      if (file) files.push(file);
    }
    if (files.length) {
      event.preventDefault();
      addFiles(files);
      return;
    }
    if (drafts.get(conversationId).pastes.length >= maxPastes) return;
    const paste = foldPastedText(clipboard.getData('text/plain'), crypto.randomUUID());
    if (!paste || !paste.text.trim()) return;
    event.preventDefault();
    drafts.update(conversationId, draft => ({ ...draft, pastes: [...draft.pastes, paste] }));
  }

  return { addFiles, onPaste, dropKind, pendingUploads, cancelUpload, attachMaterial, busy: pendingUploads.length > 0, error, clearError };
}
