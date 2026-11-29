'use client';

import './FileBrowserToolbar.css';

import * as Menu from '@radix-ui/react-dropdown-menu';
import { BookOpen, Ellipsis, FilePlus, FolderPlus, RefreshCw, Search } from 'lucide-react';
import { memo, useState } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import { requestJson } from '@/shared/http/request-json';
import { CreateEntityDialog } from '@/shared/ui/CreateEntityDialog';
import { FileActionDialogs } from './FileActionDialogs';
import { ImportFilesDialog } from './ImportFilesDialog';

export const FileBrowserToolbar = memo(function FileBrowserToolbar({ workspaceId, papersOnly, onPapersOnlyChange, onChanged, onOpenFile, onOpenCommands }: {
  workspaceId: string;
  papersOnly: boolean;
  onPapersOnlyChange: (value: boolean) => void;
  onChanged: (paths?: string[]) => void;
  onOpenCommands: () => void;
  onOpenFile: (path: string) => void;
}) {
  const t = useTranslations();
  const [creating, setCreating] = useState(false);
  const [creatingFile, setCreatingFile] = useState(false);

  return <div className="file-browser-toolbar">
    <span className="materials-heading">{t('files.materials')}</span>
    <button type="button" className="icon-button" aria-pressed={papersOnly} aria-label={t('files.papersOnly')} title={t('files.papersOnly')}
      onClick={() => onPapersOnlyChange(!papersOnly)}>
      <BookOpen size={17} aria-hidden="true" />
    </button>
    <ImportFilesDialog workspaceId={workspaceId} onImported={result => {
      onChanged([result.path]);
      if (result.main) onOpenFile(result.main);
    }} />
    <Menu.Root modal={false}>
      <Menu.Trigger className="icon-button" aria-label={t('files.materialActions')} title={t('files.materialActions')}><Ellipsis size={17} aria-hidden="true" /></Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu-surface" align="start" sideOffset={6} collisionPadding={8}>
          <Menu.Item className="menu-item" onSelect={onOpenCommands}><Search size={15} aria-hidden="true" />{t('commands.open')}</Menu.Item>
          <Menu.Item className="menu-item" onSelect={() => setCreatingFile(true)}><FilePlus size={15} aria-hidden="true" />{t('files.createFile')}</Menu.Item>
          <Menu.Item className="menu-item" onSelect={() => setCreating(true)}><FolderPlus size={15} aria-hidden="true" />{t('files.createFolder')}</Menu.Item>
          <Menu.Item className="menu-item" onSelect={() => onChanged()}><RefreshCw size={15} aria-hidden="true" />{t('files.refresh')}</Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
    {creatingFile && <FileActionDialogs workspaceId={workspaceId} action={{ kind: 'file' }} onClose={() => setCreatingFile(false)}
      onChanged={paths => { onPapersOnlyChange(false); onChanged(paths); }} onOpenFile={onOpenFile} />}
    <CreateEntityDialog title={t('files.createFolder')} open={creating} onOpenChange={setCreating} onSubmit={async name => {
      const folder = await requestJson<{ path: string }>(`/api/workspaces/${workspaceId}/files`, {
        method: 'POST', body: JSON.stringify({ path: name }),
      });
      toast.success(t('files.folderCreated'));
      onPapersOnlyChange(false);
      onChanged([folder.path]);
    }} />
  </div>;
});
