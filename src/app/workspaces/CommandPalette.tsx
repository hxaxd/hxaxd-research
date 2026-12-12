'use client';

import './CommandPalette.css';

import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import { BookOpen, Clock3, FileText, Layers2, Palette as PaletteIcon, Search, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { TaskStatusDot } from '@/app/conversations/components/TaskStatusDot';
import { taskStatus } from '@/app/conversations/task-status';
import type { Conversation } from '@/app/conversations/schema';
import { useFileList } from '@/app/files/use-file-list';
import type { EditorGroupId, EditorLayout } from '@/app/reader/editor-layout';
import { applyAppearance, readBrowserAppearance } from '@/app/settings/appearance';
import { openSettings } from '@/app/settings/components/open-settings';
import { ThemeSwatch } from '@/app/settings/components/ThemeSwatch';
import { useAppearance } from '@/app/settings/components/use-appearance';
import { colorModes, palettes, type Palette } from '@/app/settings/palettes';
import enPreferences from '@/shared/i18n/messages/en.preferences.json';
import zhPreferences from '@/shared/i18n/messages/zh-CN.preferences.json';

import { usePaletteActions, type PaletteActions } from './command-palette-actions';
import type { Workspace } from './schema';
import { isMacPlatform, matchShortcut, shortcutLabel } from './workbench-shortcuts';

const groups = ['primary', 'secondary'] as const;
const titleOf = (path: string) => path.split('/').at(-1) ?? path;
const searchable = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const themeValue = (palette: Palette) => `theme:${palette.id}`;
const themeNames: Readonly<Record<string, string>>[] = [enPreferences.themes, zhPreferences.themes];

type Props = {
  workspaceId: string;
  workspaces: Workspace[];
  revision: number;
  recentFiles: string[];
  editors: EditorLayout;
  conversations: Conversation[];
  unreadIds: ReadonlySet<string>;
  onOpenFile: (path: string) => void;
  onOpenTab: (path: string, group: EditorGroupId) => void;
  onOpenTask: (id: string) => void;
  onDismiss: () => void;
  actions: PaletteActions;
};

export function CommandPalette({ workspaceId, workspaces, revision, recentFiles, editors, conversations, unreadIds,
  onOpenFile, onOpenTab, onOpenTask, onDismiss, actions }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const appearance = useAppearance();
  const [themePicker, setThemePicker] = useState(false);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [value, setValue] = useState('');
  const previousFocus = useRef<HTMLElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const previewed = useRef(false);
  const mac = isMacPlatform();
  useEffect(() => {
    if (themePicker) return;
    const timer = setTimeout(() => setSearch(query.trim()), 150);
    return () => clearTimeout(timer);
  }, [query, themePicker]);
  const needle = searchable(query.trim());
  const matches = (...values: string[]) => !needle || values.some(text => searchable(text).includes(needle));
  const params: Record<string, string> = search ? { q: search } : { view: 'papers' };
  const { files, error } = useFileList(workspaceId, params, revision, !themePicker && search === query.trim());
  const themes = themePicker || needle
    ? palettes.filter(({ id }) => matches(id, ...themeNames.map(names => names[id] ?? '')))
    : [];
  const preview = themes.find(palette => themeValue(palette) === value);
  useLayoutEffect(() => {
    if (preview) {
      const saved = readBrowserAppearance();
      const { mode, id, base } = preview;
      applyAppearance({ ...saved, resolvedMode: mode, [mode]: { ...saved[mode], palette: id, base } });
    } else if (previewed.current) {
      applyAppearance(readBrowserAppearance());
    }
    previewed.current = !!preview;
  }, [preview]);
  useLayoutEffect(() => () => {
    if (previewed.current) applyAppearance(readBrowserAppearance());
  }, []);

  const close = (run: () => void) => () => { onDismiss(); run(); };
  const dark = appearance.resolvedMode === 'dark';
  const pick = () => {
    if (!themePicker) {
      setThemePicker(true);
      setQuery('');
      setValue(`theme:${appearance[appearance.resolvedMode].palette}`);
    }
    input.current?.focus();
  };
  const commands = usePaletteActions(actions, {
    dark, toggle: () => appearance.setMode(dark ? 'light' : 'dark'), pick,
  }, () => openSettings('general', previousFocus.current)).filter(action => matches(action.label));
  const tabs = groups.flatMap(group => editors[group].tabs.filter(tab => matches(tab.path)).map(tab => ({ group, path: tab.path })));
  const tasks = conversations.filter(task => matches(task.name));
  const otherWorkspaces = workspaces.filter(item => item.id !== workspaceId && matches(item.name));
  const documents = files?.filter(file => file.marker?.type === 'paper' || file.kind !== 'directory').slice(0, 50) ?? [];
  function selectTheme(palette: Palette) {
    appearance.setTheme(palette.mode, { palette: palette.id });
    appearance.setMode(palette.mode);
    onDismiss();
  }

  return <Dialog.Root open onOpenChange={open => { if (!open) onDismiss(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay command-palette-overlay" />
      <Dialog.Content className="command-palette" aria-describedby={undefined}
        onOpenAutoFocus={() => { previousFocus.current = document.activeElement as HTMLElement | null; }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          if (document.activeElement === document.body && !document.querySelector('[role="dialog"], [role="alertdialog"]'))
            previousFocus.current?.focus({ preventScroll: true });
        }}>
        <Dialog.Title className="visually-hidden">{t(themePicker ? 'commands.pickTheme' : 'commands.open')}</Dialog.Title>
        <Command shouldFilter={false} loop vimBindings={false} value={value} onValueChange={setValue} label={t('commands.open')}
          onKeyDown={event => {
            if (!event.repeat && matchShortcut(event.nativeEvent)?.id === 'pickTheme') {
              event.preventDefault();
              pick();
            }
          }}>
          <div className="command-search">
            {themePicker ? <PaletteIcon size={18} aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
            <Command.Input ref={input} value={query} onValueChange={setQuery} className="command-input"
              placeholder={t(themePicker ? 'commands.searchThemes' : 'commands.placeholder')} />
            <Dialog.Close className="icon-button" aria-label={t('common.close')}><X size={16} aria-hidden="true" /></Dialog.Close>
          </div>
          <Command.List className="command-list">
            {!themePicker && error && <p role="alert" className="error-message">{error}</p>}
            {!error && <Command.Empty className="command-empty">{!themePicker && files === null ? t('common.loading') : t('commands.empty')}</Command.Empty>}
            {themePicker ? colorModes.map(mode => {
              const options = themes.filter(theme => theme.mode === mode);
              return options.length > 0 && <Command.Group key={mode} heading={t(`settings.${mode}`)}>
                {options.map(palette => <ThemeItem key={palette.id} palette={palette} onSelect={selectTheme} />)}
              </Command.Group>;
            }) : <>
              {!needle && recentFiles.length > 0 && <Command.Group heading={t('commands.recent')}>
                {recentFiles.map(path => <Command.Item key={path} value={`recent:${path}`} onSelect={close(() => onOpenFile(path))}>
                  <Clock3 size={15} aria-hidden="true" /><span>{titleOf(path)}</span><small>{path}</small>
                </Command.Item>)}
              </Command.Group>}
              {tabs.length > 0 && <Command.Group heading={t('commands.tabs')}>
                {tabs.map(({ group, path }) => <Command.Item key={`${group}:${path}`} value={`tab:${group}:${path}`}
                  onSelect={close(() => onOpenTab(path, group))}>
                  <FileText size={15} aria-hidden="true" /><span>{titleOf(path)}</span><small>{path} · {t(`commands.${group}`)}</small>
                </Command.Item>)}
              </Command.Group>}
              {tasks.length > 0 && <Command.Group heading={t('commands.tasks')}>
                {tasks.map(task => <Command.Item key={task.id} value={`task:${task.id}`} onSelect={close(() => onOpenTask(task.id))}>
                  <TaskStatusDot status={taskStatus(task, unreadIds)} /><span>{task.name}</span>
                </Command.Item>)}
              </Command.Group>}
              {themes.length > 0 && <Command.Group heading={t('commands.themes')}>
                {themes.map(palette => <ThemeItem key={palette.id} palette={palette} onSelect={selectTheme} />)}
              </Command.Group>}
              {documents.length > 0 && <Command.Group heading={t('commands.files')}>
                {documents.map(file => <Command.Item key={file.path} value={`file:${file.path}`}
                  onSelect={close(() => onOpenFile(file.marker?.main ?? file.path))}>
                  {file.marker?.type === 'paper' ? <BookOpen size={15} aria-hidden="true" /> : <FileText size={15} aria-hidden="true" />}
                  <span>{file.marker?.title || file.name}</span><small>{file.path}</small>
                </Command.Item>)}
              </Command.Group>}
              {commands.length > 0 && <Command.Group heading={t('commands.actions')}>
                {commands.map(action => <Command.Item key={action.id} value={`action:${action.id}`} disabled={action.disabled}
                  onSelect={action.keepOpen ? action.run : close(action.run)}>
                  <action.icon size={15} aria-hidden="true" /><span>{action.label}</span>
                  {action.shortcut && <kbd>{shortcutLabel(action.shortcut, mac)[0]}</kbd>}
                </Command.Item>)}
              </Command.Group>}
              {otherWorkspaces.length > 0 && <Command.Group heading={t('commands.workspaces')}>
                {otherWorkspaces.map(item => <Command.Item key={item.id} value={`workspace:${item.id}`}
                  onSelect={close(() => router.push(`/workspaces/${item.id}`))}>
                  <Layers2 size={15} aria-hidden="true" /><span>{item.name}</span>
                </Command.Item>)}
              </Command.Group>}
            </>}
          </Command.List>
        </Command>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

function ThemeItem({ palette, onSelect }: { palette: Palette; onSelect: (palette: Palette) => void }) {
  const t = useTranslations('themes');
  return <Command.Item value={themeValue(palette)} onSelect={() => onSelect(palette)}>
    <ThemeSwatch palette={palette} /><span>{t(palette.id)}</span>
  </Command.Item>;
}
