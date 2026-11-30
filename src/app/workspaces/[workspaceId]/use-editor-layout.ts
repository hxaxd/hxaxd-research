'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import {
  activeTab, closeAllEditorTabs, closeEditorSplit, closeEditorTab, closeEditorTabsToRight, closeOtherEditorTabs,
  focusEditorGroup, loadEditorLayout, openEditorTab,
  includesEditorPath, otherGroup, removeEditorPath, renameEditorPath, saveEditorLayout, updateEditorPage, type EditorGroupId, type EditorLayout,
} from '@/app/files/editor-layout';
import { sameReading, type PdfPageRequest, type ReadingContext, type ViewMode } from '@/app/files/schema';

import { writeWorkbenchLocation, type Pane } from './workbench-location';

type OpenGroup = EditorGroupId | 'active' | 'beside';

export function useEditorLayout(workspaceId: string, initial: ReadingContext | null, initialPane: Pane) {
  const [editors, setEditors] = useState(() => loadEditorLayout(workspaceId, initial, window.history.state?.editorGroup));
  const current = useRef(editors);
  const [pageRequests, setPageRequests] = useState<Partial<Record<EditorGroupId, PdfPageRequest | null>>>({});
  useLayoutEffect(() => {
    const layout = current.current;
    writeWorkbenchLocation({ reading: activeTab(layout), editorGroup: layout.activeGroup, pane: initialPane });
    saveEditorLayout(workspaceId, layout);
  }, [workspaceId, initialPane]);

  const commit = useCallback((next: EditorLayout, pane?: Pane, push = false, updateLocation = true) => {
    const previous = current.current;
    const reading = activeTab(next);
    if (updateLocation && (pane || next.activeGroup !== previous.activeGroup || !sameReading(activeTab(previous), reading))) {
      writeWorkbenchLocation({ reading, editorGroup: next.activeGroup, pane }, push);
    }
    if (next === previous) return;
    current.current = next;
    setEditors(next);
    saveEditorLayout(workspaceId, next);
  }, [workspaceId]);

  const open = useCallback((tab: ReadingContext, target: OpenGroup, pane?: Pane, push?: boolean, updateLocation = true) => {
    const layout = current.current;
    const group = target === 'active' ? layout.activeGroup : target === 'beside' ? otherGroup(layout.activeGroup) : target;
    const next = openEditorTab(layout, group, tab);
    const destination = next.activeGroup;
    setPageRequests(requests => ({ ...requests, [destination]: tab.page ? { path: tab.path, page: tab.page } : null,
      ...(group !== destination && { [group]: null }) }));
    commit(next, pane, push, updateLocation);
  }, [commit]);

  const commitClose = useCallback((group: EditorGroupId, next: EditorLayout, pane?: Pane) => {
    const previous = current.current;
    if (next !== previous) {
      if (next.primary === previous.secondary) {
        setPageRequests(requests => ({ primary: requests.secondary }));
      } else if (previous[group].activePath !== next[group].activePath) {
        setPageRequests(requests => ({ ...requests, [group]: null }));
      }
    }
    commit(next, pane);
  }, [commit]);
  const close = useCallback((group: EditorGroupId, path: string, pane?: Pane) => {
    commitClose(group, closeEditorTab(current.current, group, path), pane);
  }, [commitClose]);
  const closeOthers = useCallback((group: EditorGroupId, path: string) => {
    commitClose(group, closeOtherEditorTabs(current.current, group, path));
  }, [commitClose]);
  const closeRight = useCallback((group: EditorGroupId, path: string) => {
    commitClose(group, closeEditorTabsToRight(current.current, group, path));
  }, [commitClose]);
  const closeAll = useCallback((group: EditorGroupId) => {
    commitClose(group, closeAllEditorTabs(current.current, group));
  }, [commitClose]);
  const closeActive = useCallback(() => {
    const layout = current.current;
    const path = layout[layout.activeGroup].activePath;
    if (path) close(layout.activeGroup, path, 'conversation');
  }, [close]);
  const collapse = useCallback(() => {
    const layout = current.current;
    setPageRequests(requests => ({ primary: requests[layout.activeGroup] }));
    commit(closeEditorSplit(layout));
  }, [commit]);
  const focus = useCallback((group: EditorGroupId) => commit(focusEditorGroup(current.current, group)), [commit]);
  const swapFocus = useCallback(() => focus(otherGroup(current.current.activeGroup)), [focus]);
  const setRatio = useCallback((splitRatio: number) => {
    if (splitRatio !== current.current.splitRatio) commit({ ...current.current, splitRatio });
  }, [commit]);
  const setMode = useCallback((group: EditorGroupId, path: string, mode: ViewMode) => {
    commit(openEditorTab(current.current, group, { path, mode }));
  }, [commit]);
  const setPage = useCallback((group: EditorGroupId, path: string, page: number, request?: PdfPageRequest) => {
    commit(updateEditorPage(current.current, group, path, page));
    if (request) setPageRequests(requests => requests[group] === request ? { ...requests, [group]: null } : requests);
  }, [commit]);
  const renamePath = useCallback((from: string, to: string) => {
    if (from === to) return;
    const rename = (request?: PdfPageRequest | null) => request && includesEditorPath(from, request.path)
      ? { ...request, path: `${to}${request.path.slice(from.length)}` } : request;
    setPageRequests(requests => ({ primary: rename(requests.primary), secondary: rename(requests.secondary) }));
    commit(renameEditorPath(current.current, from, to));
  }, [commit]);
  const removePath = useCallback((target: string) => {
    const previous = current.current;
    const next = removeEditorPath(previous, target);
    const keep = (request?: PdfPageRequest | null) => request && !includesEditorPath(target, request.path) ? request : null;
    const promoted = previous.primary.tabs.length > 0 && previous.primary.tabs.every(tab => includesEditorPath(target, tab.path));
    setPageRequests(requests => ({ primary: keep(promoted ? requests.secondary : requests.primary), secondary: promoted ? null : keep(requests.secondary) }));
    commit(next);
  }, [commit]);
  const navigate = useCallback((pane: Pane) => commit(current.current, pane, true), [commit]);
  const restore = useCallback((reading: ReadingContext | null) => {
    if (!reading) return;
    const group = window.history.state?.editorGroup === 'secondary' ? 'secondary' : 'primary';
    // A URL with no source-mode flag explicitly means preview.
    open(reading, group, undefined, false, false);
  }, [open]);

  return { editors, pageRequests, open, close, closeOthers, closeRight, closeAll, closeActive, collapse, focus,
    swapFocus, setRatio, setMode, setPage, navigate, restore, renamePath, removePath };
}
