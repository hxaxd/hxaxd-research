import {
  Columns2, FilePlus, FolderPlus, Keyboard, ListTodo, Maximize, MessageSquarePlus, Minimize, Moon, Palette,
  PanelLeft, PanelRight, Redo2, Settings, Sun, TextCursorInput, Upload, X,
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { ShortcutId } from './workbench-shortcuts';

export type PaletteActions = {
  toggleMaterials: () => void;
  toggleConversation: () => void;
  focusComposer: () => void;
  openTasks: () => void;
  newConversation: () => void;
  split: () => void;
  closeSplit: () => void;
  reopenTab: () => void;
  zen: () => void;
  fileAction: (kind: 'file' | 'directory' | 'import') => void;
  shortcuts: () => void;
  compact: boolean;
  focusedReading: boolean;
  hasClosedTabs: boolean;
  splitOpen: boolean;
  zenActive: boolean;
};

export function usePaletteActions(actions: PaletteActions, theme: { dark: boolean; toggle: () => void; pick: () => void }, settings: () => void) {
  const t = useTranslations();
  const commands = [
    { id: 'zen', label: t(actions.zenActive ? 'commands.exitZen' : 'commands.zen'), icon: actions.zenActive ? Minimize : Maximize,
      run: actions.zen, shortcut: 'zen', disabled: actions.compact },
    { id: 'materials', label: t('commands.toggleMaterials'), icon: PanelLeft, run: actions.toggleMaterials, shortcut: 'toggleMaterials' },
    { id: 'conversation', label: t('commands.toggleConversation'), icon: PanelRight, run: actions.toggleConversation, shortcut: 'toggleConversation' },
    { id: 'composer', label: t('commands.focusComposer'), icon: TextCursorInput, run: actions.focusComposer, shortcut: 'focusComposer' },
    { id: 'tasks', label: t('commands.openTasks'), icon: ListTodo, run: actions.openTasks, shortcut: 'toggleTasks' },
    { id: 'new-task', label: t('commands.newConversation'), icon: MessageSquarePlus, run: actions.newConversation },
    { id: 'split', label: t(actions.splitOpen ? 'commands.swapSplit' : 'commands.split'), icon: Columns2,
      run: actions.split, shortcut: 'split', disabled: !actions.focusedReading },
    ...(actions.splitOpen ? [{ id: 'close-split', label: t('commands.closeSplit'), icon: X, run: actions.closeSplit, shortcut: 'closeSplit' as const }] : []),
    { id: 'reopen-tab', label: t('commands.reopenTab'), icon: Redo2, run: actions.reopenTab, shortcut: 'reopenTab', disabled: !actions.hasClosedTabs },
    { id: 'new-file', label: t('files.createFile'), icon: FilePlus, run: () => actions.fileAction('file') },
    { id: 'new-folder', label: t('files.createFolder'), icon: FolderPlus, run: () => actions.fileAction('directory') },
    { id: 'import', label: t('files.importMaterials'), icon: Upload, run: () => actions.fileAction('import') },
    { id: 'mode', label: t(theme.dark ? 'settings.switchLight' : 'settings.switchDark'), icon: theme.dark ? Sun : Moon, run: theme.toggle },
    { id: 'themes', label: t('commands.pickTheme'), icon: Palette, run: theme.pick, shortcut: 'pickTheme', keepOpen: true },
    { id: 'settings', label: t('commands.settings'), icon: Settings, run: settings, shortcut: 'settings' },
    { id: 'shortcuts', label: t('commands.shortcuts'), icon: Keyboard, run: actions.shortcuts, shortcut: 'shortcuts' },
  ] satisfies { id: string; label: string; icon: typeof Columns2; run: () => void; shortcut?: ShortcutId; disabled?: boolean; keepOpen?: boolean }[];
  return commands;
}
