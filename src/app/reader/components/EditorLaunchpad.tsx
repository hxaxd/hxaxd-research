import { FolderOpen, Search, Upload } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { isMacPlatform, shortcutLabel } from '@/app/workspaces/workbench-shortcuts';

import { FileTypeIcon } from '@/app/files/file-icon';
import { parentDirectory } from '@/app/files/workspace-drag';

export type EditorLaunchActions = { recentFiles: string[]; onBrowse: () => void; onCommands: () => void; onImport: () => void };

export function EditorLaunchpad({ recentFiles, onBrowse, onCommands, onImport, onOpen }: EditorLaunchActions & { onOpen: (path: string) => void }) {
  const t = useTranslations();
  return <div className="reader-empty reader-launchpad">
    <div className="reader-mark" aria-hidden="true" />
    <h2>{t('files.noneOpen')}</h2>
    {recentFiles.length > 0 && <div className="reader-resume">
      <h3>{t('commands.recent')}</h3>
      <ul>{recentFiles.slice(0, 5).map(path => {
        const name = path.split('/').at(-1)!;
        const parent = parentDirectory(path);
        return <li key={path}><button type="button" title={path} onClick={() => onOpen(path)}>
          <FileTypeIcon name={name} size={15} /><span>{name}</span>{parent && <small>{parent}</small>}
        </button></li>;
      })}</ul>
    </div>}
    <div className="reader-launch-actions">
      <button type="button" className="button secondary" onClick={onBrowse}><FolderOpen size={16} aria-hidden="true" />{t('files.browse')}</button>
      <button type="button" className="button secondary" onClick={onCommands}><Search size={16} aria-hidden="true" />{t('commands.open')}
        <kbd aria-hidden="true">{shortcutLabel('openPalette', isMacPlatform())[0]}</kbd></button>
      <button type="button" className="button secondary" onClick={onImport}><Upload size={16} aria-hidden="true" />{t('files.importMaterials')}</button>
    </div>
  </div>;
}
