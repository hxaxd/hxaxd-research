import { useCallback, useLayoutEffect, useState } from 'react';

import { includesEditorPath, type EditorGroupId, type EditorTab } from '@/app/files/editor-layout';

type ClosedTab = { group: EditorGroupId; tab: EditorTab };
const uniquePaths = (paths: string[]) => [...new Set(paths)].slice(0, 8);

export function useEditorHistory(workspaceId: string, initialPath: string | undefined) {
  const key = `research-recent-files:${workspaceId}`;
  const [recentFiles, setRecentFiles] = useState(() => {
    let paths: string[] = [];
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      if (Array.isArray(stored)) paths = stored.filter(path => typeof path === 'string' && path.length > 0);
    } catch { /* Missing or invalid history starts empty. */ }
    return uniquePaths(initialPath ? [initialPath, ...paths] : paths);
  });
  const [closedTabs, setClosedTabs] = useState<ClosedTab[]>([]);
  useLayoutEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(recentFiles)); } catch { /* History is optional. */ }
  }, [key, recentFiles]);

  const recordOpen = useCallback((path: string, group: EditorGroupId) => {
    setRecentFiles(paths => paths[0] === path ? paths : uniquePaths([path, ...paths]));
    setClosedTabs(tabs => tabs.some(item => item.group === group && item.tab.path === path)
      ? tabs.filter(item => item.group !== group || item.tab.path !== path) : tabs);
  }, []);
  const recordClose = useCallback((group: EditorGroupId, tabs: EditorTab[]) => {
    if (tabs.length) setClosedTabs(stack => [
      ...tabs.map(tab => ({ group, tab })),
      ...stack.filter(item => item.group !== group || !tabs.some(tab => tab.path === item.tab.path)),
    ].slice(0, 15));
  }, []);
  const forgetClosed = useCallback((entry: ClosedTab) => {
    setClosedTabs(stack => stack.filter(item => item !== entry));
  }, []);
  const renameInHistory = useCallback((from: string, to: string) => {
    const rename = (path: string) => includesEditorPath(from, path) ? `${to}${path.slice(from.length)}` : path;
    setRecentFiles(paths => uniquePaths(paths.map(rename)));
    setClosedTabs(stack => {
      const renamed = new Map<string, ClosedTab>();
      for (const { group, tab } of stack) {
        const path = rename(tab.path);
        const id = `${group}:${path}`;
        if (!renamed.has(id)) renamed.set(id, { group, tab: { ...tab, path } });
      }
      return [...renamed.values()];
    });
  }, []);
  const removeFromHistory = useCallback((target: string) => {
    setRecentFiles(paths => paths.filter(path => !includesEditorPath(target, path)));
    setClosedTabs(stack => stack.filter(item => !includesEditorPath(target, item.tab.path)));
  }, []);
  return { recentFiles, closedTab: closedTabs[0], recordOpen, recordClose, forgetClosed, renameInHistory, removeFromHistory };
}
