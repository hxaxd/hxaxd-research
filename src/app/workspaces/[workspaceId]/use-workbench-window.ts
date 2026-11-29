import { useCallback, useEffect, useEffectEvent, useState } from 'react';

import type { Conversation } from '@/app/conversations/schema';
import { activeTab, type EditorGroupId, type EditorLayout } from '@/app/files/editor-layout';
import type { ReadingContext } from '@/app/files/schema';

import { readWorkbenchLocation, rememberWorkspace, resolveConversationId, writeWorkbenchLocation, type Pane } from './workbench-location';

export function useWorkbenchWindow({ workspaceId, editors, pane, conversationId, conversations, restore, setPane, activateConversation, allowLeave }: {
  workspaceId: string;
  editors: EditorLayout;
  pane: Pane;
  conversationId: string | null;
  conversations: Conversation[];
  restore: (reading: ReadingContext | null) => void;
  setPane: (pane: Pane) => void;
  activateConversation: (id: string | null) => void;
  allowLeave: (groups: EditorGroupId[]) => boolean | Promise<boolean>;
}) {
  const [commandsOpen, setCommandsOpen] = useState(false);
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return;
      if (document.querySelector('[role="dialog"]:not(.command-palette)')) return;
      event.preventDefault();
      setCommandsOpen(open => !open);
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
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
  return { commandsOpen, openCommands, closeCommands };
}
