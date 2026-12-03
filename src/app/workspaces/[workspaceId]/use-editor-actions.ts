import { useCallback } from 'react';

import { activeTab, includesEditorPath, otherGroup, type EditorGroupId } from '@/app/files/editor-layout';
import type { ReadingContext } from '@/app/files/schema';
import { documentReading } from '@/app/files/workspace-link';

import { useEditorGuard } from './use-editor-guard';
import type { useEditorLayout } from './use-editor-layout';
import type { Pane } from './workbench-location';

export function useEditorActions(editor: ReturnType<typeof useEditorLayout>, navigate: (pane: Pane) => void, setPane: (pane: Pane) => void) {
  const { editors, open, close, closeOthers, closeRight, closeAll, closeActive, collapse, focus, reopenClosed, reopenGroup, closedTab } = editor;
  const reading = activeTab(editors);
  const revealEditor = useCallback((group: EditorGroupId) => {
    focus(group);
    navigate('reader');
  }, [focus, navigate]);
  const { guard, allowLeave, editRefs, dialog: unsavedDialog } = useEditorGuard(revealEditor);
  const openDocument = useCallback((target: ReadingContext, group: EditorGroupId | 'active' | 'beside' = 'active') => {
    const destination = group === 'active' ? editors.activeGroup : group === 'beside' ? otherGroup(editors.activeGroup) : group;
    guard(editors[destination].activePath === target.path ? [] : [destination], () => {
      const next = documentReading(target);
      // Plain file and tab opens preserve any mode/position already stored in that group.
      if (target.mode === undefined) delete next.mode;
      open(next, destination, 'reader', true);
      setPane('reader');
    });
  }, [editors, guard, open, setPane]);
  const openBeside = useCallback((target: ReadingContext) => openDocument(target, 'beside'), [openDocument]);
  const openFileBeside = useCallback((path: string) => openDocument({ path }, 'secondary'), [openDocument]);
  const openFile = useCallback((path: string) => openDocument({ path }), [openDocument]);
  const openTab = (path: string, group: EditorGroupId) => openDocument({ path }, group);
  const reopenTab = () => {
    if (!closedTab) return;
    guard(editors[reopenGroup].activePath === closedTab.tab.path ? [] : [reopenGroup], () => {
      reopenClosed();
      setPane('reader');
    });
  };
  const guardTabClose = useCallback((id: EditorGroupId, removes: (path: string) => boolean, action: () => void) => {
    const path = editors[id].activePath;
    const groups: EditorGroupId[] = path && removes(path) ? [id] : [];
    if (id === 'primary' && editors.primary.tabs.every(tab => removes(tab.path))) groups.push('secondary');
    guard(groups, action);
  }, [editors, guard]);
  const closeTab = useCallback((id: EditorGroupId, path: string) => {
    guardTabClose(id, tab => tab === path, () => close(id, path));
  }, [close, guardTabClose]);
  const closeOtherTabs = useCallback((id: EditorGroupId, path: string) => {
    guardTabClose(id, tab => tab !== path, () => closeOthers(id, path));
  }, [closeOthers, guardTabClose]);
  const closeTabsToRight = useCallback((id: EditorGroupId, path: string) => {
    const tabs = editors[id].tabs;
    const index = tabs.findIndex(tab => tab.path === path);
    if (index < 0) return;
    guardTabClose(id, tab => tabs.findIndex(item => item.path === tab) > index, () => closeRight(id, path));
  }, [editors, closeRight, guardTabClose]);
  const closeAllTabs = useCallback((id: EditorGroupId) => {
    guardTabClose(id, () => true, () => closeAll(id));
  }, [closeAll, guardTabClose]);
  const clearReading = useCallback(() => {
    if (!reading) return;
    guardTabClose(editors.activeGroup, tab => tab === reading.path, () => {
      closeActive();
      setPane('conversation');
    });
  }, [closeActive, editors.activeGroup, reading, guardTabClose, setPane]);
  const collapseSplit = useCallback(() => {
    guard(editors.activeGroup === 'primary' ? ['secondary'] : ['primary', 'secondary'], collapse);
  }, [collapse, editors.activeGroup, guard]);
  const allowMutation = useCallback((target: string, kind: 'move' | 'delete') => {
    const groups = (['primary', 'secondary'] as const).filter(id => {
      const path = editors[id].activePath;
      return path && includesEditorPath(target, path);
    });
    if (kind === 'delete' && !groups.includes('secondary') && editors.primary.tabs.every(tab => includesEditorPath(target, tab.path)))
      groups.push('secondary');
    return allowLeave(groups);
  }, [allowLeave, editors]);
  return { guard, allowLeave, editRefs, unsavedDialog, openDocument, openBeside, openFileBeside, openFile, openTab, reopenTab,
    closeTab, closeOtherTabs, closeTabsToRight, closeAllTabs, clearReading, collapseSplit, allowMutation };
}
