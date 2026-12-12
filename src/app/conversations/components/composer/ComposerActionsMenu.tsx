import './ComposerActionsMenu.css';

import * as Popover from '@radix-ui/react-popover';
import { ArrowLeft, ChevronRight, FileText, Folder, Paperclip, Plus, Search, Terminal } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslations } from 'use-intl';

import { useFileList } from '@/app/files/use-file-list';
import { parentDirectory } from '@/app/files/workspace-drag';

import type { ContextUsage } from '../../schema';
import { skillCommandPrefix, type SkillCommand } from '@/app/skills/commands';
import { ContextUsageDetails } from './ContextUsageIndicator';

type View = 'main' | 'files' | 'skills';

export function ComposerActionsMenu({ workspaceId, fileRevision, recentFiles, skillCommands, usage, compacting,
  disableCompact, onCompact, onFiles, onAttach, onSkill, focusInput }: {
  workspaceId: string;
  fileRevision: number;
  recentFiles: string[];
  skillCommands: SkillCommand[];
  usage?: ContextUsage | null;
  compacting: boolean;
  disableCompact: boolean;
  onCompact: () => void;
  onFiles: (files: File[]) => void;
  onAttach: (path: string) => void;
  onSkill: (command: string) => void;
  focusInput: () => void;
}) {
  const t = useTranslations('conversations');
  const [open, setOpen] = useState(false);
  const [{ view, animate }, setView] = useState<{ view: View; animate: boolean }>({ view: 'main', animate: false });
  const [query, setQuery] = useState('');
  const [directory, setDirectory] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const focusDraft = useRef(false);
  const content = useRef<HTMLDivElement>(null);
  const q = query.trim();
  const params: Record<string, string> = q ? { q } : directory ? { path: directory } : {};
  const { files, error } = useFileList(workspaceId, params, fileRevision, open && view === 'files');
  const recent = !q && !directory ? [...new Set(recentFiles)] : [];
  const entries = [
    ...recent.map(path => ({ key: path, path, name: path, folder: false })),
    ...(files ?? []).flatMap(item => {
      if (!q && item.kind === 'directory') {
        return [{ key: `folder:${item.path}`, path: item.path, name: item.name, folder: true }];
      }
      const path = item.kind === 'file' ? item.path : item.marker?.main;
      return path && !recent.includes(path) ? [{ key: item.path, path, name: q ? item.path : item.name, folder: false }] : [];
    }),
  ];
  const skills = skillCommands.filter(skill => skill.name.toLowerCase().includes(q.toLowerCase()));

  useLayoutEffect(() => {
    if (!open) return;
    if (view !== 'main') search.current?.focus();
    else content.current?.querySelector('button')?.focus();
  }, [open, view, directory]);

  function switchView(next: View, animate = true) {
    setQuery('');
    if (next === 'main') setDirectory('');
    setView({ view: next, animate });
  }

  function changeOpen(value: boolean) {
    if (value) switchView('main', false);
    else setDirectory('');
    setOpen(value);
  }

  function goBack() {
    if (view === 'files' && directory) {
      setQuery('');
      setDirectory(parentDirectory(directory));
    } else switchView('main');
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    if (!buttons.length) return;
    const index = buttons.findIndex(button => button === document.activeElement);
    const next = event.key === 'ArrowDown' ? (index + 1) % buttons.length : (index <= 0 ? buttons.length - 1 : index - 1);
    event.preventDefault();
    buttons[next].focus();
  }

  function choose(action: () => void) {
    action();
    focusDraft.current = true;
    changeOpen(false);
  }

  function renderSkill({ name }: SkillCommand) {
    return <button key={name} type="button" className="menu-item" onClick={() => choose(() => onSkill(`${skillCommandPrefix}${name} `))}>
      <Terminal size={16} aria-hidden="true" /><span>{name}</span>
    </button>;
  }

  const label = t('composerActions');
  const browsing = view === 'files' && directory !== '';
  const back = t(browsing ? 'actionsParentDirectory' : 'actionsBack');
  const searchLabel = t(view === 'files' ? 'searchWorkspaceFiles' : 'searchSkills');
  return <Popover.Root open={open} onOpenChange={changeOpen}>
    <Popover.Trigger className="icon-button composer-actions-trigger" aria-label={label} title={label}>
      <Plus size={20} aria-hidden="true" />
    </Popover.Trigger>
    <input ref={input} type="file" multiple hidden onChange={event => {
      onFiles(Array.from(event.currentTarget.files ?? []));
      event.currentTarget.value = '';
    }} />
    <Popover.Portal>
      <Popover.Content ref={content} className="composer-actions-menu menu-surface" side="top" align="start" sideOffset={6}
        collisionPadding={8} aria-label={label} onKeyDown={navigate} onCloseAutoFocus={event => {
          if (!focusDraft.current) return;
          event.preventDefault();
          focusDraft.current = false;
          focusInput();
        }}>
        <div key={view} className={animate ? 'composer-actions-view' : undefined}>
          {view === 'main' ? <>
            <button type="button" className="menu-item" onClick={() => { input.current?.click(); changeOpen(false); }}>
              <Paperclip size={16} aria-hidden="true" />{t('uploadFile')}
            </button>
            <button type="button" className="menu-item" onClick={() => switchView('files')}>
              <FileText size={16} aria-hidden="true" />{t('attachWorkspaceFile')}
            </button>
            {skillCommands.length > 0 && <div className="composer-actions-section" role="group" aria-label={t('insertSkill')}>
              {skillCommands.length <= 4 ? skillCommands.map(renderSkill) :
                <button type="button" className="menu-item" onClick={() => switchView('skills')}>
                  <Terminal size={16} aria-hidden="true" />{t('insertSkill')}
                </button>}
            </div>}
            {(usage || compacting) && <div className="composer-actions-section">
              <ContextUsageDetails usage={usage} compacting={compacting} disabled={disableCompact} onCompact={onCompact} />
            </div>}
          </> : <>
            <div className="menu-search composer-actions-search">
              <button type="button" className="icon-button" aria-label={back} title={back} onClick={goBack}>
                <ArrowLeft size={16} aria-hidden="true" />
              </button>
              <Search size={16} aria-hidden="true" />
              <input ref={search} type="search" value={query} aria-label={searchLabel} placeholder={browsing ? directory : searchLabel}
                onChange={event => setQuery(event.target.value)} />
            </div>
            {view === 'files' ? <>
              {entries.map(({ key, path, name, folder }) => <button key={key} type="button" className="menu-item" title={path}
                onClick={() => folder ? setDirectory(path) : choose(() => onAttach(path))}>
                {folder ? <Folder size={16} aria-hidden="true" /> : <FileText size={16} aria-hidden="true" />}<span>{name}</span>
                {folder && <ChevronRight className="composer-actions-chevron" size={16} aria-hidden="true" />}
              </button>)}
              {error && <div className="composer-actions-status" role="alert">{error}</div>}
              {files && !entries.length && <div className="composer-actions-status" role="status">{t('noWorkspaceFiles')}</div>}
            </> : skills.map(renderSkill)}
          </>}
        </div>
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}
