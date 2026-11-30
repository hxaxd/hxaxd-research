'use client';

import './FileBrowserToolbar.css';

import * as Menu from '@radix-ui/react-dropdown-menu';
import { BookOpen, Ellipsis, FilePlus, FolderPlus, RefreshCw, Search } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { ImportFilesDialog } from './ImportFilesDialog';
import type { ImportResult } from '../../schema';
import type { FileAction } from './FileActionDialogs';

export function FileBrowserToolbar({ workspaceId, papersOnly, onPapersOnlyChange, onChanged, onOpenCommands,
  onAction, importOpen, onImportOpenChange, onImported }: {
  workspaceId: string;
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
    <span className="materials-heading">{t('files.materials')}</span>
    <button type="button" className="icon-button" aria-pressed={papersOnly} aria-label={t('files.papersOnly')} title={t('files.papersOnly')}
      onClick={() => onPapersOnlyChange(!papersOnly)}>
      <BookOpen size={17} aria-hidden="true" />
    </button>
    <ImportFilesDialog workspaceId={workspaceId} open={importOpen} onOpenChange={onImportOpenChange} onImported={onImported} />
    <Menu.Root modal={false}>
      <Menu.Trigger className="icon-button" aria-label={t('files.materialActions')} title={t('files.materialActions')}><Ellipsis size={17} aria-hidden="true" /></Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu-surface" align="start" sideOffset={6} collisionPadding={8}>
          <Menu.Item className="menu-item" onSelect={onOpenCommands}><Search size={15} aria-hidden="true" />{t('commands.open')}</Menu.Item>
          <Menu.Item className="menu-item" onSelect={() => onAction({ kind: 'file' })}><FilePlus size={15} aria-hidden="true" />{t('files.createFile')}</Menu.Item>
          <Menu.Item className="menu-item" onSelect={() => onAction({ kind: 'directory' })}><FolderPlus size={15} aria-hidden="true" />{t('files.createFolder')}</Menu.Item>
          <Menu.Item className="menu-item" onSelect={onChanged}><RefreshCw size={15} aria-hidden="true" />{t('files.refresh')}</Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  </div>;
}
