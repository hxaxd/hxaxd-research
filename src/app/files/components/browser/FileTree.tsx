'use client';

import './FileTree.css';

import * as Menu from '@radix-ui/react-dropdown-menu';
import { clsx } from 'clsx';
import { BookMarked, BookOpen, ChevronRight, Columns2, Ellipsis, FilePlus, FileText, Folder, FolderOpen, FolderPlus, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import { requestJson } from '@/shared/http/request-json';
import { ContextMenu, ContextMenuItem, ContextMenuSeparator } from '@/shared/ui/ContextMenu';
import { CopyFilePathItem, DownloadFileItem } from '../FilePathMenuItems';
import { FileTypeIcon } from '../../file-icon';
import type { FileEntry } from '../../schema';
import type { FileAction } from './FileActionDialogs';

export type FileListRevisions = { revision: number; all: number; directories: ReadonlyMap<string, number> };

type TreeProps = {
  workspaceId: string;
  revisions: FileListRevisions;
  activePath: string | null;
  onOpenFile: (path: string) => void;
  onOpenBeside: (path: string) => void;
  compact: boolean;
  onChanged: (paths?: string[]) => void;
  onAction: (action: FileAction) => void;
};

export function useFileList(workspaceId: string, params: Record<string, string>, revision: number, enabled = true) {
  const url = `/api/workspaces/${workspaceId}/files?${new URLSearchParams(params)}`;
  const [result, setResult] = useState<{ url: string; files: FileEntry[] | null; error: string } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void requestJson<FileEntry[]>(url, { signal: controller.signal })
      .then(files => setResult({ url, files, error: '' }))
      .catch(error => { if (!controller.signal.aborted) setResult({ url, files: null, error: error.message }); });
    return () => controller.abort();
  }, [url, revision, enabled]);
  return enabled && result?.url === url ? result : { files: null, error: '' };
}

export function FileTree({ directory, ...props }: TreeProps & { directory: string }) {
  const t = useTranslations();
  const revision = props.revisions.directories.get(directory) ?? props.revisions.all;
  const { files, error } = useFileList(props.workspaceId, { path: directory }, revision);
  return <div className={clsx('file-tree', !directory && 'file-tree-root')}>
    {error && <p className="error-message" role="alert">{error}</p>}
    {!error && files === null && <p className="empty-small" role="status">{t('common.loading')}</p>}
    {!error && files?.length === 0 && <p className="empty-small">{t('files.empty')}</p>}
    {files?.map(file => file.kind === 'directory'
      ? <FileTreeFolder key={file.path} file={file} {...props} />
      : <FileRow key={file.path} workspaceId={props.workspaceId} file={file} activePath={props.activePath} onOpenFile={props.onOpenFile} onOpenBeside={props.compact ? undefined : props.onOpenBeside} onAction={props.onAction} />)}
  </div>;
}

export function FileRow({ workspaceId, file, activePath, onOpenFile, onOpenBeside, onAction, showPath }: {
  workspaceId: string; file: FileEntry; activePath: string | null; onOpenFile: (path: string) => void; onOpenBeside?: (path: string) => void;
  onAction: TreeProps['onAction']; showPath?: boolean;
}) {
  const t = useTranslations();
  const active = activePath === file.path;
  return <ContextMenu trigger={<div className={clsx('file-tree-row file-leaf', active && 'selected')}><button type="button" className="file-open" title={file.path}
    aria-current={active ? 'true' : undefined} onClick={() => onOpenFile(file.path)}>
    <FileTypeIcon name={file.name} size={15} />
    <span>{file.name}</span>
    {showPath && file.path.includes('/') && <small className="file-location">{file.path.slice(0, file.path.lastIndexOf('/'))}</small>}
  </button>
    {onOpenBeside && <button type="button" className="icon-button file-open-beside" aria-label={t('files.openBeside')}
      title={t('files.openBeside')} onClick={() => onOpenBeside(file.path)}><Columns2 size={15} aria-hidden="true" /></button>}
    <Menu.Root modal={false}>
      <Menu.Trigger className="icon-button file-row-menu" aria-label={t('files.actions')} title={t('files.actions')}>
        <Ellipsis size={14} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu-surface" align="end" sideOffset={4} collisionPadding={8}>
          {onOpenBeside && <Menu.Item className="menu-item" onSelect={() => onOpenBeside(file.path)}>
            <Columns2 size={15} aria-hidden="true" />{t('files.openBeside')}</Menu.Item>}
          <MutationItems path={file.path} onAction={onAction} />
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  </div>}>
    <ContextMenuItem onSelect={() => onOpenFile(file.path)}><FileText size={15} aria-hidden="true" />{t('files.open')}</ContextMenuItem>
    {onOpenBeside && <ContextMenuItem onSelect={() => onOpenBeside(file.path)}>
      <Columns2 size={15} aria-hidden="true" />{t('files.openBeside')}
    </ContextMenuItem>}
    <CopyFilePathItem path={file.path} />
    <DownloadFileItem workspaceId={workspaceId} path={file.path} />
    <ContextMenuSeparator />
    <ContextMutationItems path={file.path} onAction={onAction} />
  </ContextMenu>;
}

export function FileTreeFolder({ file, showPath, ...props }: TreeProps & { file: FileEntry; showPath?: boolean }) {
  const t = useTranslations();
  const inside = !!props.activePath?.startsWith(`${file.path}/`);
  const [open, setOpen] = useState(() => inside && file.marker?.type !== 'paper');
  const paper = file.marker?.type === 'paper' ? file.marker : undefined;
  const main = paper?.main;
  const active = !!main && props.activePath === main;
  const toggle = () => setOpen(value => !value);
  const create = (kind: 'file' | 'directory') => {
    setOpen(true);
    props.onAction({ kind, parent: file.path });
  };
  async function mark(type: 'paper' | null) {
    try {
      await requestJson(`/api/workspaces/${props.workspaceId}/files`, {
        method: 'PATCH', body: JSON.stringify({ path: file.path, type }),
      });
      toast.success(t(type ? 'files.markedPaper' : 'files.unmarkedPaper'));
      props.onChanged([file.path]);
    } catch (error) {
      toast.error((error as Error).message);
    }
  }
  return <div className={clsx('file-tree-folder', paper && 'is-paper', open && 'is-open')}>
    <ContextMenu trigger={<div className={clsx('file-tree-row', (active || (inside && !open)) && 'selected')}>
      <button type="button" className="folder-toggle" aria-label={t(open ? 'common.collapse' : 'common.expand')}
        aria-expanded={open} onClick={toggle}>
        <ChevronRight className="folder-chevron" size={13} aria-hidden="true" />
      </button>
      <button type="button" className="file-open" title={paper?.title ?? file.path}
        aria-current={active ? 'true' : undefined}
        onClick={() => main ? props.onOpenFile(main) : toggle()}>
        {paper ? <BookOpen size={15} aria-hidden="true" />
          : open ? <FolderOpen size={15} aria-hidden="true" /> : <Folder size={15} aria-hidden="true" />}
        <span>{paper?.title || file.name}</span>
        {showPath && file.path.includes('/') && <small className="file-location">{file.path.slice(0, file.path.lastIndexOf('/'))}</small>}
      </button>
      <Menu.Root modal={false}>
        <Menu.Trigger className="icon-button file-row-menu" aria-label={t('files.folderActions')} title={t('files.folderActions')}>
          <Ellipsis size={14} aria-hidden="true" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content className="menu-surface" align="end" sideOffset={4} collisionPadding={8}>
            {main && <Menu.Item className="menu-item" onSelect={() => props.onOpenFile(main)}>
              <FileText size={15} aria-hidden="true" />{t('files.openMain')}</Menu.Item>}
            {main && <Menu.Item className="menu-item" onSelect={() => props.onOpenBeside(main)}>
              <Columns2 size={15} aria-hidden="true" />{t('files.openBeside')}</Menu.Item>}
            <Menu.Item className="menu-item" onSelect={() => setOpen(true)}><FolderOpen size={15} aria-hidden="true" />{t('files.openFolder')}</Menu.Item>
            <Menu.Item className="menu-item" onSelect={() => void mark(paper ? null : 'paper')}>
              <BookMarked size={15} aria-hidden="true" />{t(paper ? 'files.unmarkPaper' : 'files.markPaper')}
            </Menu.Item>
            <Menu.Separator className="menu-separator" />
            <Menu.Item className="menu-item" onSelect={() => create('file')}>
              <FilePlus size={15} aria-hidden="true" />{t('files.createFileHere')}</Menu.Item>
            <Menu.Item className="menu-item" onSelect={() => create('directory')}>
              <FolderPlus size={15} aria-hidden="true" />{t('files.createFolderHere')}</Menu.Item>
            <MutationItems path={file.path} onAction={props.onAction} />
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </div>}>
      {main && <ContextMenuItem onSelect={() => props.onOpenFile(main)}>
        <FileText size={15} aria-hidden="true" />{t('files.openMain')}
      </ContextMenuItem>}
      {main && !props.compact && <ContextMenuItem onSelect={() => props.onOpenBeside(main)}>
        <Columns2 size={15} aria-hidden="true" />{t('files.openBeside')}
      </ContextMenuItem>}
      <ContextMenuItem onSelect={toggle}>
        {open ? <Folder size={15} aria-hidden="true" /> : <FolderOpen size={15} aria-hidden="true" />}
        {t(open ? 'common.collapse' : 'common.expand')}
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => void mark(paper ? null : 'paper')}>
        <BookMarked size={15} aria-hidden="true" />{t(paper ? 'files.unmarkPaper' : 'files.markPaper')}
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => create('file')}><FilePlus size={15} aria-hidden="true" />{t('files.createFileHere')}</ContextMenuItem>
      <ContextMenuItem onSelect={() => create('directory')}><FolderPlus size={15} aria-hidden="true" />{t('files.createFolderHere')}</ContextMenuItem>
      <CopyFilePathItem path={file.path} />
      <ContextMenuSeparator />
      <ContextMutationItems path={file.path} onAction={props.onAction} />
    </ContextMenu>
    {open && <FileTree {...props} directory={file.path} />}
  </div>;
}

function ContextMutationItems({ path, onAction }: { path: string; onAction: TreeProps['onAction'] }) {
  const t = useTranslations();
  return <>
    <ContextMenuItem onSelect={() => onAction({ kind: 'move', path })}>
      <Pencil size={15} aria-hidden="true" />{t('files.renameMove')}</ContextMenuItem>
    <ContextMenuItem danger onSelect={() => onAction({ kind: 'delete', path })}>
      <Trash2 size={15} aria-hidden="true" />{t('files.delete')}</ContextMenuItem>
  </>;
}

function MutationItems({ path, onAction }: { path: string; onAction: TreeProps['onAction'] }) {
  const t = useTranslations();
  return <>
    <Menu.Item className="menu-item" onSelect={() => onAction({ kind: 'move', path })}>
      <Pencil size={15} aria-hidden="true" />{t('files.renameMove')}</Menu.Item>
    <Menu.Item className="menu-item menu-item-danger" onSelect={() => onAction({ kind: 'delete', path })}>
      <Trash2 size={15} aria-hidden="true" />{t('files.delete')}</Menu.Item>
  </>;
}
