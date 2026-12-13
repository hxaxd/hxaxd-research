'use client';

import './FileBrowserToolbar.css';

import * as Menu from '@radix-ui/react-dropdown-menu';
import { BookOpen, Ellipsis, FilePlus, FolderPlus, RefreshCw, Search, X } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { ImportFilesDialog } from './ImportFilesDialog';
import type { ImportResult } from '../../schema';
import type { FileAction } from './FileActionDialogs';

export function FileBrowserToolbar({ workspaceId, query, onQueryChange, papersOnly, onPapersOnlyChange, onChanged, onOpenCommands,
  onAction, importOpen, onImportOpenChange, onImported }: {
  workspaceId: string;
  query: string;
  onQueryChange: (value: string) => void;
  papersOnly: boolean;
  onPapersOnlyChange: (value: boolean) => void;
  onChanged: () => void;
  onOpenCommands: () => void;
  onAction: (action: FileAction) => void;
  importOpen: boolean;
  onImportOpenChange: (open: boolean) => void;
  onImported: (result: ImportResult) => void;
}) {
  const t = useTranslations();
  return <div className="file-browser-toolbar">
    <label className="file-search">
      <Search size={14} aria-hidden="true" />
      <input type="search" value={query} onChange={event => onQueryChange(event.target.value)}
        onKeyDown={event => { if (event.key === 'Escape' && query) { event.stopPropagation(); onQueryChange(''); } }}
        aria-label={t('files.search')} placeholder={t('files.search')} maxLength={200} />
      {query && <button type="button" className="icon-button" aria-label={t('files.clearSearch')} title={t('files.clearSearch')}
        onClick={() => onQueryChange('')}><X size={13} aria-hidden="true" /></button>}
    </label>
    <div className="file-browser-actions">
      <button type="button" className="icon-button" aria-pressed={papersOnly} aria-label={t('files.papersOnly')} title={t('files.papersOnly')}
        onClick={() => onPapersOnlyChange(!papersOnly)}>
        <BookOpen size={16} aria-hidden="true" />
      </button>
      <ImportFilesDialog workspaceId={workspaceId} open={importOpen} onOpenChange={onImportOpenChange} onImported={onImported} />
      <Menu.Root modal={false}>
        <Menu.Trigger className="icon-button" aria-label={t('files.materialActions')} title={t('files.materialActions')}><Ellipsis size={16} aria-hidden="true" /></Menu.Trigger>
        <Menu.Portal>
          <Menu.Content className="menu-surface" align="end" sideOffset={6} collisionPadding={8}>
            <Menu.Item className="menu-item" onSelect={onOpenCommands}><Search size={15} aria-hidden="true" />{t('commands.open')}</Menu.Item>
            <Menu.Item className="menu-item" onSelect={() => onAction({ kind: 'file' })}><FilePlus size={15} aria-hidden="true" />{t('files.createFile')}</Menu.Item>
            <Menu.Item className="menu-item" onSelect={() => onAction({ kind: 'directory' })}><FolderPlus size={15} aria-hidden="true" />{t('files.createFolder')}</Menu.Item>
            <Menu.Item className="menu-item" onSelect={onChanged}><RefreshCw size={15} aria-hidden="true" />{t('files.refresh')}</Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </div>
  </div>;
}
