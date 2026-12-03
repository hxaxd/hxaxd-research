import { useCallback, useEffect, useEffectEvent, useState } from 'react';

import type { Conversation } from '@/app/conversations/schema';
import { activeTab, type EditorGroupId, type EditorLayout } from '@/app/files/editor-layout';
import type { ReadingContext } from '@/app/files/schema';

import { openSettings } from '@/app/settings/components/open-settings';

import { matchShortcut, type ShortcutId } from '../workbench-shortcuts';
import { readWorkbenchLocation, rememberWorkspace, resolveConversationId, writeWorkbenchLocation, type Pane } from './workbench-location';

type WorkbenchShortcut = Exclude<ShortcutId, 'openPalette' | 'pickTheme' | 'settings' | 'shortcuts' | 'numberedTab'>;

export function useWorkbenchWindow({ workspaceId, editors, pane, conversationId, conversations, restore, setPane, activateConversation, allowLeave, shortcuts, onNumberedTab }: {
  workspaceId: string;
  editors: EditorLayout;
  pane: Pane;
  conversationId: string | null;
  conversations: Conversation[];
  restore: (reading: ReadingContext | null) => void;
  setPane: (pane: Pane) => void;
  activateConversation: (id: string | null) => void;
  allowLeave: (groups: EditorGroupId[]) => boolean | Promise<boolean>;
  shortcuts: Partial<Record<WorkbenchShortcut, () => void>>;
  onNumberedTab: (index: number) => void;
}) {
  const [commandsOpen, setCommandsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const handleShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat) return;
    const match = matchShortcut(event);
    if (!match || document.querySelector(':is([role="dialog"]:not(.command-palette), [role="alertdialog"]):not([data-state="closed"]), dialog[open]')) return;
    if (match.id === 'pickTheme') return; // The second chord is local to the command palette.
    if (event.altKey && event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
    const action = match.id === 'numberedTab' ? () => onNumberedTab(match.index)
      : match.id === 'openPalette' ? () => setCommandsOpen(open => !open)
      : match.id === 'shortcuts' ? () => setShortcutsOpen(true)
      : match.id === 'settings' ? () => openSettings('general', commandsOpen ? null : document.activeElement as HTMLElement | null)
      : shortcuts[match.id];
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    if (match.id !== 'openPalette') setCommandsOpen(false);
    action();
  });
  useEffect(() => {
    window.addEventListener('keydown', handleShortcut, true);
    return () => window.removeEventListener('keydown', handleShortcut, true);
  }, []);
  useEffect(() => {
    const preventFileNavigation = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    };
    window.addEventListener('dragover', preventFileNavigation, true);
    window.addEventListener('drop', preventFileNavigation, true);
    return () => {
      window.removeEventListener('dragover', preventFileNavigation, true);
      window.removeEventListener('drop', preventFileNavigation, true);
    };
  }, []);

  const restoreNavigation = useEffectEvent(() => {
    const location = readWorkbenchLocation(new URLSearchParams(window.location.search));
    const group = window.history.state?.editorGroup === 'secondary' ? 'secondary' : 'primary';
    const allowed = allowLeave(location.reading && editors[group].activePath !== location.reading.path ? [group] : []);
    const finish = (proceed: boolean) => {
      if (proceed) {
        restore(location.reading);
        setPane(location.pane);
        activateConversation(resolveConversationId(conversations, location.conversation));
        rememberWorkspace();
      } else writeWorkbenchLocation({ reading: activeTab(editors), editorGroup: editors.activeGroup, pane, conversation: conversationId ?? undefined });
    };
    if (typeof allowed === 'boolean') finish(allowed);
    else void allowed.then(finish);
  });
  useEffect(() => {
    rememberWorkspace();
    window.addEventListener('popstate', restoreNavigation);
    return () => window.removeEventListener('popstate', restoreNavigation);
  }, [workspaceId]);
  const openCommands = useCallback(() => setCommandsOpen(true), []);
  const closeCommands = useCallback(() => setCommandsOpen(false), []);
  const openShortcuts = useCallback(() => setShortcutsOpen(true), []);
  const closeShortcuts = useCallback(() => setShortcutsOpen(false), []);
  return { commandsOpen, openCommands, closeCommands, shortcutsOpen, openShortcuts, closeShortcuts };
}
