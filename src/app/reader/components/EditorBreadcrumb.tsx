import './EditorBreadcrumb.css';

import * as Menu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronRight, Folder, LocateFixed } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { FileTypeIcon } from '@/app/files/file-icon';
import { useFileList } from '@/app/files/use-file-list';
import { parentDirectory } from '@/app/files/workspace-drag';

export function EditorBreadcrumb({ workspaceId, path, revision, onOpen, onReveal }: {
  workspaceId: string; path: string; revision: number; onOpen: (path: string) => void; onReveal: (path: string) => void;
}) {
  const t = useTranslations('files');
  const segments = path.split('/');
  const trail = useRef<HTMLDivElement>(null);
  useEffect(() => { if (trail.current) trail.current.scrollLeft = trail.current.scrollWidth; }, [path]);
  return <nav className="editor-breadcrumb" aria-label={t('breadcrumb')}>
    <div className="editor-breadcrumb-trail" ref={trail}>
      {segments.map((name, index) => {
        const partial = segments.slice(0, index + 1).join('/');
        const last = index === segments.length - 1;
        return <span className="editor-breadcrumb-segment" key={partial}>
          {index > 0 && <ChevronRight size={12} aria-hidden="true" />}
          <BreadcrumbMenu {...{ workspaceId, name, path, revision, onOpen, onReveal }} directory={last ? parentDirectory(path) : partial} />
        </span>;
      })}
    </div>
    <button type="button" className="icon-button editor-breadcrumb-reveal" aria-label={t('revealInTree')} title={t('revealInTree')}
      onClick={() => onReveal(path)}><LocateFixed size={15} aria-hidden="true" /></button>
  </nav>;
}

function BreadcrumbMenu({ workspaceId, name, path, directory, revision, onOpen, onReveal }: {
  workspaceId: string; name: string; path: string; directory: string; revision: number;
  onOpen: (path: string) => void; onReveal: (path: string) => void;
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const revealing = useRef(false);
  const { files, error } = useFileList(workspaceId, { path: directory }, revision, open);
  return <Menu.Root modal={false} open={open} onOpenChange={setOpen}>
    <Menu.Trigger className="editor-breadcrumb-trigger" title={name} aria-label={t('files.breadcrumbSegment', { name })}>{name}</Menu.Trigger>
    <Menu.Portal>
      <Menu.Content className="menu-surface editor-breadcrumb-menu" align="start" sideOffset={4} collisionPadding={8}
        onCloseAutoFocus={event => { if (revealing.current) event.preventDefault(); revealing.current = false; }}>
        {error || !files?.length ? <Menu.Label className="menu-label">
          {error || t(files ? 'files.empty' : 'common.loading')}
        </Menu.Label> : files.map(file => <Menu.Item className="menu-item" key={file.path} onSelect={() => {
          if (file.kind === 'directory') { revealing.current = true; onReveal(file.path); }
          else onOpen(file.path);
        }}>
          {file.kind === 'directory' ? <Folder size={15} aria-hidden="true" /> : <FileTypeIcon name={file.name} size={15} />}
          <span aria-current={file.path === path ? 'page' : undefined}>{file.name}</span>
          {file.path === path && <Check className="editor-breadcrumb-check" size={14} aria-hidden="true" />}
        </Menu.Item>)}
      </Menu.Content>
    </Menu.Portal>
  </Menu.Root>;
}
