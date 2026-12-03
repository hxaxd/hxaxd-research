import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { useTranslations } from 'use-intl';

import { workspaceConversationEventSchema, type WorkspaceConversationEvent } from '@/app/conversations/schema';
import { includesEditorPath, type EditorLayout } from '@/app/files/editor-layout';
import { fileChangeSchema, readerRequestSchema, type ReaderRequest } from '@/app/files/schema';
import type { Workspace } from '@/app/workspaces/schema';
import { requestJson } from '@/shared/http/request-json';

export function useWorkspaceFiles({ workspaceId, editors, onWorkspaceChange, onReaderRequest, onConversationEvent }: {
  workspaceId: string;
  editors: EditorLayout;
  onWorkspaceChange: (workspace: Workspace) => void;
  onReaderRequest: (request: ReaderRequest) => void;
  onConversationEvent: (event: WorkspaceConversationEvent) => void;
}) {
  const t = useTranslations();
  const [fileLists, setFileLists] = useState({ revision: 0, all: 0, directories: new Map<string, number>() });
  const [fileRevisions, setFileRevisions] = useState<Record<string, number>>({});
  const [fileError, setFileError] = useState('');

  const refreshFiles = useCallback((paths?: string[]) => {
    if (paths?.length === 0) return;
    setFileLists(current => {
      const revision = current.revision + 1;
      const all = { revision, all: revision, directories: new Map<string, number>() };
      if (!paths) return all;
      const directories = new Map(current.directories);
      directories.set('', revision);
      for (const path of paths) {
        let parent = path.replace(/\/+$/, '');
        if (!parent) return all;
        while (parent) {
          directories.set(parent, revision);
          if (directories.size > 512) return all;
          parent = parent.slice(0, Math.max(0, parent.lastIndexOf('/')));
        }
      }
      return { ...current, revision, directories };
    });
  }, []);
  const reloadFile = useCallback((path: string) => {
    setFileRevisions(current => ({ ...current, [path]: (current[path] ?? 0) + 1 }));
  }, []);
  const filesChanged = useEffectEvent((paths: string[]) => {
    refreshFiles(paths);
    const openPaths = new Set([...editors.primary.tabs, ...editors.secondary.tabs].map(tab => tab.path));
    for (const path of openPaths) if (paths.some(target => !target || includesEditorPath(target, path))) reloadFile(path);
  });
  const displayDocument = useEffectEvent(onReaderRequest);
  const updateConversation = useEffectEvent(onConversationEvent);

  useEffect(() => {
    const stream = new EventSource(`/api/workspaces/${workspaceId}/files/events`);
    const controller = new AbortController();
    stream.addEventListener('reader', (event) => {
      try {
        displayDocument(readerRequestSchema.parse(JSON.parse(event.data)));
      } catch (error) {
        setFileError((error as Error).message);
      }
    });
    stream.addEventListener('conversation', (event) => {
      try {
        updateConversation(workspaceConversationEventSchema.parse(JSON.parse(event.data)));
      } catch (error) {
        setFileError((error as Error).message);
      }
    });
    stream.onmessage = (event) => {
      try {
        const { paths } = fileChangeSchema.parse(JSON.parse(event.data));
        filesChanged(paths);
        setFileError('');
        if (paths.includes('workspace.json') || paths.includes('')) {
          void requestJson<Workspace>(`/api/workspaces/${workspaceId}`, { signal: controller.signal })
            .then(onWorkspaceChange)
            .catch((error) => {
              if (!controller.signal.aborted) setFileError(error.message);
            });
        }
      } catch (error) {
        setFileError((error as Error).message);
      }
    };
    stream.onerror = () => setFileError(t('files.reconnecting'));
    let connected = false;
    stream.onopen = () => {
      if (connected) filesChanged(['']);
      else refreshFiles();
      connected = true;
      setFileError('');
    };
    return () => {
      controller.abort();
      stream.close();
    };
  }, [workspaceId, refreshFiles, t, onWorkspaceChange]);

  return { fileLists, fileRevisions, fileError, refreshFiles, reloadFile };
}
