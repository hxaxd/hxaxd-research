'use client';

import './FileBrowser.css';

import { Search, X } from 'lucide-react';
import { memo, useEffect, useState } from 'react';
import { useTranslations } from 'use-intl';

import { FileRow, FileTree, FileTreeFolder, useFileList, type FileListRevisions } from './FileTree';

export const FileBrowser = memo(function FileBrowser({ workspaceId, papersOnly, revisions, activePath, onOpenFile, onOpenBeside, compact, onChanged }: {
  workspaceId: string;
  papersOnly: boolean;
  revisions: FileListRevisions;
  activePath: string | null;
  onOpenFile: (path: string) => void;
  onOpenBeside: (path: string) => void;
  compact: boolean;
  onChanged: (paths?: string[]) => void;
}) {
  const t = useTranslations();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 200);
    return () => clearTimeout(timer);
  }, [query]);
  const flat = papersOnly || !!search;
  const params: Record<string, string> = papersOnly ? { view: 'papers' } : {};
  if (search) params.q = search;
  const searching = query.trim() !== search;
  const { files, error } = useFileList(workspaceId, params, revisions.revision, flat && !searching);
  const tree = { workspaceId, revisions, activePath, onOpenFile, onOpenBeside, compact, onChanged };
  return (
    <section className="file-browser">
      <label className="file-search">
        <Search size={14} aria-hidden="true" />
        <input type="search" value={query} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === 'Escape' && query) { event.stopPropagation(); setQuery(''); } }}
          aria-label={t('files.search')} placeholder={t('files.search')} maxLength={200} />
        {query && <button type="button" className="icon-button" aria-label={t('files.clearSearch')} title={t('files.clearSearch')}
          onClick={() => setQuery('')}><X size={13} aria-hidden="true" /></button>}
      </label>
      {!flat && !searching && <FileTree {...tree} directory="" />}
      {(flat || searching) && <>
        {error && <p role="alert" className="error-message">{error}</p>}
        {!error && files === null && <p className="empty-small" role="status">{t('common.loading')}</p>}
        {!error && files?.length === 0 && <p className="empty-small">{t(search ? 'files.noMatches' : 'files.noPapers')}</p>}
        <div className="file-tree file-tree-root">
          {files?.map(file => file.kind === 'directory'
            ? <FileTreeFolder key={file.path} file={file} showPath {...tree} />
            : <FileRow key={file.path} file={file} showPath activePath={activePath} onOpenFile={onOpenFile} onOpenBeside={compact ? undefined : onOpenBeside} />)}
        </div>
      </>}
    </section>
  );
});
