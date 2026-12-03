import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type RefObject } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import { imageClipMimeTypeSchema, maxFileAttachments, maxImageClipBytes, maxImageClips, type ImportResult } from '@/app/files/schema';
import { materialDocument, workspaceDrag } from '@/app/files/workspace-drag';
import { requestJson } from '@/shared/http/request-json';

import { attachWorkspaceFile } from './attach-workspace-file';
import type { ConversationDrafts } from './use-conversation-drafts';

function readImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',', 2)[1]);
    reader.onerror = () => reject(reader.error);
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
  const batch = useRef<AbortController | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => batch.current?.abort(), []);

  const addFiles = useCallback(async (files: File[]) => {
    if (!files.length || batch.current) return;
    const controller = new AbortController();
    batch.current = controller;
    setBusy(true);
    setError('');
    const errors = new Set<string>();
    try {
      for (const file of files) {
        if (controller.signal.aborted) break;
        try {
          const mime = imageClipMimeTypeSchema.safeParse(file.type);
          if (mime.success) {
            const checkCount = (count: number) => {
              if (count >= maxImageClips) throw new Error(t('imageCount', { value0: maxImageClips }));
            };
            checkCount(drafts.get(conversationId).clips.length);
            if (file.size > maxImageClipBytes || !file.size) throw new Error(t('attachmentImageSize'));
            const data = await readImage(file);
            controller.signal.throwIfAborted();
            drafts.update(conversationId, draft => {
              checkCount(draft.clips.length);
              return { ...draft, clips: [...draft.clips, { name: file.name.trim().slice(0, 260) || 'image.png', mimeType: mime.data, data }] };
            });
          } else {
            if (drafts.get(conversationId).attachments.length >= maxFileAttachments)
              throw new Error(t('attachmentCount', { value0: maxFileAttachments }));
            setUploading(true);
            const form = new FormData();
            form.append('metadata', JSON.stringify({ target: 'inbox', paper: false }));
            form.append('files', file);
            const { path } = await requestJson<ImportResult>(`/api/workspaces/${workspaceId}/imports`, {
              method: 'POST', body: form, signal: controller.signal,
            });
            controller.signal.throwIfAborted();
            onFilesChanged([path]);
            if (!attachWorkspaceFile(drafts, conversationId, path)) throw new Error(t('attachmentCount', { value0: maxFileAttachments }));
          }
        } catch (error) {
          if (!controller.signal.aborted) errors.add(error instanceof Error ? error.message : t('attachmentRead'));
        }
      }
    } finally {
      batch.current = null;
      if (!controller.signal.aborted) {
        setError([...errors].join(' · '));
        setBusy(false);
        setUploading(false);
      }
    }
  }, [workspaceId, conversationId, drafts, onFilesChanged, t]);

  useEffect(() => {
    const composer = area.current;
    const panel = composer?.closest<HTMLElement>('.conversation-panel');
    if (!panel || !composer) return;
    let depth = 0;
    const enter = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      if (++depth === 1) setDragging(true);
    };
    const leave = () => {
      if (depth > 0 && --depth === 0) setDragging(false);
    };
    const reset = () => {
      depth = 0;
      setDragging(false);
    };
    function existingPath(event: DragEvent, dropping = false) {
      if (!event.dataTransfer || !(event.target instanceof Node) || !composer!.contains(event.target)) return null;
      const drag = workspaceDrag(event.dataTransfer, dropping);
      return drag?.type === 'material' ? materialDocument(drag.item) : null;
    }
    const over = (event: DragEvent) => {
      if (existingPath(event)) {
        event.preventDefault();
        event.dataTransfer!.dropEffect = 'copy';
        setDragging(true);
      } else if (depth === 0) setDragging(false);
    };
    const leaveComposer = (event: DragEvent) => {
      if (depth === 0 && (!(event.relatedTarget instanceof Node) || !composer.contains(event.relatedTarget))) setDragging(false);
    };
    const drop = (event: DragEvent) => {
      const path = existingPath(event, true);
      if (path) {
        event.preventDefault();
        if (!attachWorkspaceFile(drafts, conversationId, path)) toast.error(t('attachmentCount', { value0: maxFileAttachments }));
        composer.scrollIntoView({ block: 'nearest' });
        textarea.current?.focus({ preventScroll: true });
      } else if (event.dataTransfer?.types.includes('Files')) {
        event.preventDefault();
        void addFiles(Array.from(event.dataTransfer.files));
      }
      setDragging(false);
    };
    panel.addEventListener('dragenter', enter);
    panel.addEventListener('dragleave', leave);
    panel.addEventListener('drop', drop);
    panel.addEventListener('dragover', over);
    composer.addEventListener('dragleave', leaveComposer);
    window.addEventListener('drop', reset);
    window.addEventListener('dragend', reset);
    return () => {
      panel.removeEventListener('dragenter', enter);
      panel.removeEventListener('dragleave', leave);
      panel.removeEventListener('drop', drop);
      panel.removeEventListener('dragover', over);
      composer.removeEventListener('dragleave', leaveComposer);
      window.removeEventListener('drop', reset);
      window.removeEventListener('dragend', reset);
    };
  }, [addFiles, area, textarea, drafts, conversationId, t]);

  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const clipboard = event.clipboardData;
    const files = Array.from(clipboard.files);
    if (!files.length) for (const item of clipboard.items) {
      if (item.kind !== 'file') continue;
      const file = item.getAsFile();
      if (file) files.push(file);
    }
    if (!files.length) return;
    event.preventDefault();
    void addFiles(files);
  }

  return { addFiles, onPaste, dragging, busy, uploading, error };
}
