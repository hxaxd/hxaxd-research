'use client';

import './FileBrowser.css';

import { FilePlus, FolderPlus, RefreshCw, Search, Upload, X } from 'lucide-react';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type { Editor } from '@/app/reader/use-editor';
import { requestJson } from '@/shared/http/request-json';
import { ContextMenu, ContextMenuItem } from '@/shared/ui/ContextMenu';

import { FileActionDialogs, type FileAction } from './FileActionDialogs';
import { FileBrowserToolbar } from './FileBrowserToolbar';
import { useFileList } from '../../use-file-list';
import { FileRow, FileTree, FileTreeFolder, type FileListRevisions } from './FileTree';
import { useTreeDrop, type MoveMaterial } from './use-tree-drop';
import { navigateTree, type RevealRequest } from './use-tree-row';

export type FileBrowserAction = FileAction | { kind: 'import' };

export const FileBrowser = memo(function FileBrowser({
  workspaceId, reader, revisions, compact, onChanged, onOpenCommands, action, onAction, onAttach, revealRequest, visible,
}: {
  workspaceId: string;
  reader: Pick<Editor, 'reading' | 'openFile' | 'openFileBeside' | 'renamePath' | 'removePath' | 'allowMutation'>;
  visible: boolean;
  revealRequest: RevealRequest | null;
  onAttach: (path: string) => void;
  onOpenCommands: () => void;
  revisions: FileListRevisions;
  compact: boolean;
  onChanged: (paths?: string[]) => void;
  action: FileBrowserAction | null;
  onAction: (action: FileBrowserAction | null) => void;
}) {
  const t = useTranslations();
  const { openFile: onOpenFile, openFileBeside: onOpenBeside, allowMutation, renamePath, removePath } = reader;
  const activePath = reader.reading?.path ?? null;
  const [papersOnly, setPapersOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 200);
    return () => clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    if (!revealRequest) return;
    setQuery('');
    setSearch('');
    setPapersOnly(false);
  }, [revealRequest]);
  const claimed = useRef(0);
  const claimReveal = useCallback((id: number) => {
    if (!visible || claimed.current === id) return false;
    claimed.current = id;
    return true;
  }, [visible]);
  async function moveFile(path: string, to: string) {
    if (!await allowMutation(path, 'move')) return false;
    const result = await requestJson<{ path: string; to: string }>(`/api/workspaces/${workspaceId}/file`, {
      method: 'PATCH', body: JSON.stringify({ path, to }),
    });
    renamePath(result.path, result.to);
    onChanged([result.path, result.to]);
    return true;
  }

  const move: MoveMaterial = async (path, to, kind) => {
    try {
      if (!await moveFile(path, to)) return false;
      toast.success(t(kind === 'rename' ? 'files.renamed' : 'files.moved'));
      return true;
    } catch (error) {
      toast.error((error as Error).message);
      return false;
    }
  };
  const rootDrop = useTreeDrop('', move);
  const flat = papersOnly || !!search;
  const params: Record<string, string> = papersOnly ? { view: 'papers' } : {};
  if (search) params.q = search;
  const searching = query.trim() !== search;
  const { files, error } = useFileList(workspaceId, params, revisions.revision, flat && !searching);
  const tree = { workspaceId, revisions, activePath, onOpenFile, onOpenBeside, compact, onChanged, onAction,
    move, onAttach, revealRequest: flat || searching ? null : revealRequest, claimReveal };
  return <>
    <FileBrowserToolbar workspaceId={workspaceId} papersOnly={papersOnly} onPapersOnlyChange={setPapersOnly}
      onChanged={() => onChanged()} onOpenCommands={onOpenCommands} onAction={onAction}
      importOpen={action?.kind === 'import'} onImportOpenChange={open => onAction(open ? { kind: 'import' } : null)} onImported={result => {
        onChanged([result.path]);
        if (result.main) onOpenFile(result.main);
      }} />
    <section className="file-browser">
      <label className="file-search">
        <Search size={14} aria-hidden="true" />
        <input type="search" value={query} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === 'Escape' && query) { event.stopPropagation(); setQuery(''); } }}
          aria-label={t('files.search')} placeholder={t('files.search')} maxLength={200} />
        {query && <button type="button" className="icon-button" aria-label={t('files.clearSearch')} title={t('files.clearSearch')}
          onClick={() => setQuery('')}><X size={13} aria-hidden="true" /></button>}
      </label>
      <ContextMenu trigger={<div className="file-browser-tree" data-drop-root={rootDrop.target || undefined} onKeyDown={navigateTree} {...rootDrop.handlers}>
      {!flat && !searching && <FileTree {...tree} directory="" />}
      {(flat || searching) && <>
        {error && <p role="alert" className="error-message">{error}</p>}
        {!error && files === null && <p className="empty-small" role="status">{t('common.loading')}</p>}
        {!error && files?.length === 0 && <p className="empty-small">{t(search ? 'files.noMatches' : 'files.noPapers')}</p>}
        <div className="file-tree file-tree-root">
          {files?.map(file => file.kind === 'directory'
            ? <FileTreeFolder key={file.path} file={file} showPath {...tree} />
            : <FileRow key={file.path} file={file} showPath {...tree} />)}
        </div>
      </>}
      </div>}>
        <ContextMenuItem onSelect={() => onAction({ kind: 'file' })}><FilePlus size={15} aria-hidden="true" />{t('files.createFile')}</ContextMenuItem>
        <ContextMenuItem onSelect={() => onAction({ kind: 'directory' })}><FolderPlus size={15} aria-hidden="true" />{t('files.createFolder')}</ContextMenuItem>
        <ContextMenuItem onSelect={() => onAction({ kind: 'import' })}><Upload size={15} aria-hidden="true" />{t('files.importMaterials')}</ContextMenuItem>
        <ContextMenuItem onSelect={() => onChanged()}><RefreshCw size={15} aria-hidden="true" />{t('files.refreshList')}</ContextMenuItem>
        <ContextMenuItem onSelect={onOpenCommands}><Search size={15} aria-hidden="true" />{t('commands.openPalette')}</ContextMenuItem>
      </ContextMenu>
    </section>
    {action && action.kind !== 'import' && <FileActionDialogs workspaceId={workspaceId} action={action} onClose={() => onAction(null)}
      onOpenFile={onOpenFile} onChanged={paths => {
        if ((action.kind === 'file' || action.kind === 'directory') && !action.parent) setPapersOnly(false);
        onChanged(paths);
      }} onMove={moveFile} onDelete={async path => {
        if (!await allowMutation(path, 'delete')) return false;
        await requestJson(`/api/workspaces/${workspaceId}/file?${new URLSearchParams({ path })}`, { method: 'DELETE' });
        removePath(path);
        onChanged([path]);
        return true;
      }} />}
  </>;
});
