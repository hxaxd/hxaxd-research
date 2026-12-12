import { useCallback, useEffect, useEffectEvent, useState } from 'react';

import type { Conversation } from '@/app/conversations/schema';
import type { Editor } from '@/app/reader/use-editor';

import { openSettings } from '@/app/settings/components/open-settings';

import { matchShortcut, type ShortcutId } from '../workbench-shortcuts';
import { readWorkbenchLocation, rememberWorkspace, resolveConversationId, writeWorkbenchLocation, type Pane } from '../workbench-location';

type WorkbenchShortcut = Exclude<ShortcutId, 'openPalette' | 'pickTheme' | 'settings' | 'shortcuts' | 'numberedTab'>;

export function useWorkbenchWindow({ workspaceId, editor, pane, conversationId, conversations, setPane, activateConversation, shortcuts, onNumberedTab }: {
  workspaceId: string;
  editor: Pick<Editor, 'restore' | 'reading' | 'editors'>;
  pane: Pane;
  conversationId: string | null;
  conversations: Conversation[];
  setPane: (pane: Pane) => void;
  activateConversation: (id: string | null) => void;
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

  const restoreNavigation = useEffectEvent(async () => {
    const location = readWorkbenchLocation(new URLSearchParams(window.location.search));
    const group = window.history.state?.editorGroup === 'secondary' ? 'secondary' : 'primary';
    if (await editor.restore(location.reading, group)) {
      setPane(location.pane);
      activateConversation(resolveConversationId(conversations, location.conversation));
      rememberWorkspace();
    } else {
      writeWorkbenchLocation({ reading: editor.reading, editorGroup: editor.editors.activeGroup, pane, conversation: conversationId });
    }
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
