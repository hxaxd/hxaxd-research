import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { useTranslations } from 'use-intl';

import { workspaceConversationEventSchema, type WorkspaceConversationEvent } from '@/app/conversations/schema';
import { includesEditorPath, type EditorLayout } from '@/app/reader/editor-layout';
import { fileChangeSchema, readerRequestSchema, type ReaderRequest } from '@/app/files/schema';
import type { Workspace } from '@/app/workspaces/schema';
import { connectEvents } from '@/shared/http/connect-events';
import { requestJson } from '@/shared/http/request-json';

export function useWorkspaceEvents({ workspaceId, editors, onWorkspaceChange, onReaderRequest, onConversationEvent }: {
  workspaceId: string;
  editors: EditorLayout;
  onWorkspaceChange: (workspace: Workspace) => void;
  onReaderRequest: (request: ReaderRequest) => void;
  onConversationEvent: (event: WorkspaceConversationEvent) => void;
}) {
  const t = useTranslations();
  const [fileLists, setFileLists] = useState({ revision: 0, all: 0, directories: new Map<string, number>() });
  const [fileRevisions, setFileRevisions] = useState<Record<string, number>>({});
  const [eventError, setEventError] = useState('');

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
    const controller = new AbortController();
    function refreshWorkspace(paths: string[]) {
      filesChanged(paths);
      if (paths.includes('workspace.json') || paths.includes('')) {
        void requestJson<Workspace>(`/api/workspaces/${workspaceId}`, { signal: controller.signal })
          .then(onWorkspaceChange)
          .catch(error => {
            if (!controller.signal.aborted) setEventError(error.message);
          });
      }
    }
    function receive(event: MessageEvent<string>) {
      try {
        const data: unknown = JSON.parse(event.data);
        if (event.type === 'reader') displayDocument(readerRequestSchema.parse(data));
        else if (event.type === 'conversation') updateConversation(workspaceConversationEventSchema.parse(data));
        else refreshWorkspace(fileChangeSchema.parse(data).paths);
        setEventError('');
      } catch (error) {
        setEventError((error as Error).message);
      }
    }
    let connected = false;
    const close = connectEvents(`/api/workspaces/${workspaceId}/events`, stream => {
      stream.addEventListener('reader', receive);
      stream.addEventListener('conversation', receive);
      stream.onmessage = receive;
      stream.onerror = () => setEventError(t('files.reconnecting'));
      stream.onopen = () => {
        if (connected) refreshWorkspace(['']);
        else refreshFiles();
        connected = true;
        setEventError('');
      };
    });
    return () => {
      controller.abort();
      close();
    };
  }, [workspaceId, refreshFiles, t, onWorkspaceChange]);

  return { fileLists, fileRevisions, eventError, refreshFiles, reloadFile };
}
