'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { sameReading, type PdfPageRequest, type ReadingContext, type ViewMode } from '@/app/files/schema';
import { writeWorkbenchLocation, type Pane } from '@/app/workspaces/workbench-location';
import {
  activeTab, closeEditorSplit, closeEditorTabs, departingEditors, editorGroups, focusEditorGroup,
  includesEditorPath, loadEditorLayout, moveEditorTab, openEditorTab, otherGroup, removeEditorPath,
  renamedPath, renameEditorPath, saveEditorLayout, updateEditorPage, type CloseTabs, type EditorGroupId, type EditorLayout,
} from './editor-layout';
import { useEditorGuard } from './use-editor-guard';
import { useEditorHistory } from './use-editor-history';

type PageRequests = Partial<Record<EditorGroupId, PdfPageRequest | null>>;
type OpenGroup = EditorGroupId | 'active' | 'beside';

export function useEditor(workspaceId: string, initial: ReadingContext | null, initialPane: Pane, setPane: (pane: Pane) => void) {
  const [editors, setEditors] = useState(() => loadEditorLayout(workspaceId, initial, window.history.state?.editorGroup));
  const current = useRef(editors);
  const reading = activeTab(editors);
  const comparison = activeTab(editors, otherGroup(editors.activeGroup));
  const [pageRequests, setPageRequests] = useState<PageRequests>({});
  const { recentFiles, closedTab, recordOpen, recordClose, forgetClosed, renameInHistory, removeFromHistory } =
    useEditorHistory(workspaceId, reading?.path);

  useLayoutEffect(() => {
    const layout = current.current;
    writeWorkbenchLocation({ reading: activeTab(layout), editorGroup: layout.activeGroup, pane: initialPane });
    saveEditorLayout(workspaceId, layout);
  }, [workspaceId, initialPane]);

  const commit = useCallback((next: EditorLayout, pane?: Pane, restore = false) => {
    const previous = current.current;
    const tab = activeTab(next);
    if (pane) setPane(pane);
    if (!restore && (pane || next.activeGroup !== previous.activeGroup || !sameReading(activeTab(previous), tab))) {
      writeWorkbenchLocation({ reading: tab, editorGroup: next.activeGroup, pane }, !!pane);
    }
    if (next === previous) return;
    current.current = next;
    setEditors(next);
    saveEditorLayout(workspaceId, next);
  }, [workspaceId, setPane]);

  const navigate = useCallback((pane: Pane) => commit(current.current, pane), [commit]);
  const { guard, allowLeave, editRefs, dialog } = useEditorGuard(group => commit(focusEditorGroup(current.current, group), 'reader'));

  const showTab = useCallback((next: EditorLayout, tab: ReadingContext, restore = false) => {
    const group = next.activeGroup;
    setPageRequests(requests => ({ ...requests, [group]: tab.page ? { path: tab.path, page: tab.page } : null }));
    recordOpen(tab.path, group);
    commit(next, restore ? undefined : 'reader', restore);
  }, [commit, recordOpen]);

  const openDocument = useCallback((tab: ReadingContext, target: OpenGroup = 'active', onOpened?: () => void) => {
    const before = current.current;
    const group = target === 'active' ? before.activeGroup : target === 'beside' ? otherGroup(before.activeGroup) : target;
    const next = openEditorTab(before, group, tab);
    guard(departingEditors(before, next), () => {
      onOpened?.();
      showTab(next, tab);
    });
  }, [guard, showTab]);
  const openFile = useCallback((path: string) => openDocument({ path }), [openDocument]);
  const openBeside = useCallback((tab: ReadingContext) => openDocument(tab, 'beside'), [openDocument]);
  const openFileBeside = useCallback((path: string) => openDocument({ path }, 'secondary'), [openDocument]);

  function reopenTab() {
    if (!closedTab) return;
    const group = closedTab.group === 'secondary' && !editors.secondary.tabs.length ? 'primary' : closedTab.group;
    openDocument(closedTab.tab, group, () => forgetClosed(closedTab));
  }

  async function restore(tab: ReadingContext | null, group: EditorGroupId) {
    const before = current.current;
    const next = tab ? openEditorTab(before, group, tab) : before;
    if (!await allowLeave(departingEditors(before, next))) return false;
    if (tab) showTab(next, tab, true);
    return true;
  }

  const placeTab = useCallback((from: EditorGroupId, path: string, to: EditorGroupId, index?: number, splitRight?: boolean) => {
    const before = current.current;
    if (splitRight && before[from].tabs.length === 1) {
      openDocument(before[from].tabs[0], to);
      return;
    }
    const next = moveEditorTab(before, from, path, to, index);
    if (from === to || next === before) return commit(next);
    guard(departingEditors(before, next), () => {
      const tab = activeTab(next)!;
      setPageRequests(requests => ({ ...requests,
        [from]: before[from].activePath === path ? null : requests[from], [to]: null,
        [next.activeGroup]: tab.page ? { path, page: tab.page } : null }));
      recordOpen(path, next.activeGroup);
      commit(next);
    });
  }, [commit, guard, openDocument, recordOpen]);

  const closeTab = useCallback((group: EditorGroupId, path: string, action: CloseTabs = 'one', pane?: Pane) => {
    const before = current.current;
    const next = closeEditorTabs(before, group, path, action);
    guard(departingEditors(before, next), () => {
      const promoted = next.primary === before.secondary;
      const closed = before[group].tabs.filter(tab => promoted || !next[group].tabs.includes(tab)).reverse();
      const index = closed.findIndex(tab => tab.path === before[group].activePath);
      if (index > 0) closed.unshift(...closed.splice(index, 1));
      recordClose(group, closed);
      if (promoted) setPageRequests(requests => ({ primary: requests.secondary }));
      else if (before[group].activePath !== next[group].activePath)
        setPageRequests(requests => ({ ...requests, [group]: null }));
      commit(next, pane);
    });
  }, [commit, guard, recordClose]);

  const collapseSplit = useCallback(() => {
    const before = current.current;
    const next = closeEditorSplit(before);
    guard(departingEditors(before, next), () => {
      setPageRequests(requests => ({ primary: requests[before.activeGroup] }));
      commit(next);
    });
  }, [commit, guard]);

  const allowMutation = useCallback((target: string, kind: 'move' | 'delete') => {
    const before = current.current;
    if (kind === 'delete') return allowLeave(departingEditors(before, removeEditorPath(before, target)));
    return allowLeave(editorGroups.filter(id => {
      const path = before[id].activePath;
      return path && includesEditorPath(target, path);
    }));
  }, [allowLeave]);

  const renamePath = useCallback((from: string, to: string) => {
    const rename = (request?: PdfPageRequest | null) => request && { ...request, path: renamedPath(request.path, from, to) };
    setPageRequests(requests => ({ primary: rename(requests.primary), secondary: rename(requests.secondary) }));
    renameInHistory(from, to);
    commit(renameEditorPath(current.current, from, to));
  }, [commit, renameInHistory]);

  const removePath = useCallback((target: string) => {
    const before = current.current;
    const next = removeEditorPath(before, target);
    setPageRequests(requests => {
      const keep = (group: EditorGroupId) => requests[group]?.path === next[group].activePath ? requests[group] : null;
      const primary = next.primary.activePath === requests.secondary?.path && before.primary.activePath !== next.primary.activePath
        ? requests.secondary : keep('primary');
      return { primary, secondary: keep('secondary') };
    });
    removeFromHistory(target);
    commit(next);
  }, [commit, removeFromHistory]);

  const setPage = useCallback((group: EditorGroupId, path: string, page: number, request?: PdfPageRequest) => {
    commit(updateEditorPage(current.current, group, path, page));
    if (request) setPageRequests(requests => requests[group] === request ? { ...requests, [group]: null } : requests);
  }, [commit]);
  const setMode = useCallback((group: EditorGroupId, path: string, mode: ViewMode) => {
    commit(openEditorTab(current.current, group, { path, mode }));
  }, [commit]);
  const focus = useCallback((group: EditorGroupId) => commit(focusEditorGroup(current.current, group)), [commit]);
  const swapFocus = useCallback(() => focus(otherGroup(current.current.activeGroup)), [focus]);
  const setRatio = useCallback((splitRatio: number) => {
    if (splitRatio !== current.current.splitRatio) commit({ ...current.current, splitRatio });
  }, [commit]);
  const clearReading = useCallback(() => {
    const layout = current.current;
    const path = layout[layout.activeGroup].activePath;
    if (path) closeTab(layout.activeGroup, path, 'one', 'conversation');
  }, [closeTab]);

  return {
    editors, reading, secondaryReading: sameReading(reading, comparison) ? null : comparison,
    split: editors.secondary.tabs.length > 0, recentFiles, hasClosedTabs: !!closedTab, pageRequests,
    openDocument, openFile, openBeside, openFileBeside, reopenTab, closeTab, placeTab, collapseSplit, clearReading,
    guard, editRefs, dialog, allowMutation, renamePath, removePath,
    focus, swapFocus, setRatio, setMode, setPage, navigate, restore,
  };
}

export type Editor = ReturnType<typeof useEditor>;
