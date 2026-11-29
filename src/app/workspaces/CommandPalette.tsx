'use client';

import './CommandPalette.css';

import { Command } from 'cmdk';
import { BookOpen, FileText, Folder, Layers2, MessageSquarePlus, PanelLeft, PanelRight, Search, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { useFileList } from '@/app/files/components/browser/FileTree';
import type { Workspace } from './schema';

type Action = { id: string; label: string; icon: ReactNode; run: () => void };

export function CommandPalette({ workspaceId, workspaces, revision, onOpenFile, onDismiss, compact, actions }: {
  workspaceId: string;
  workspaces: Workspace[];
  revision: number;
  onOpenFile: (path: string) => void;
  onDismiss: () => void;
  compact: boolean;
  actions: { toggleMaterials: () => void; toggleConversation: () => void; newConversation: () => void };
}) {
  const t = useTranslations();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 150);
    return () => clearTimeout(timer);
  }, [query]);
  const params: Record<string, string> = search ? { q: search } : { view: 'papers' };
  const { files, error } = useFileList(workspaceId, params, revision, search === query.trim());
  const needle = query.trim().toLowerCase();
  const commands: Action[] = [
    { id: 'materials', label: t(compact ? 'files.materials' : 'commands.toggleMaterials'), icon: <PanelLeft size={15} aria-hidden="true" />, run: actions.toggleMaterials },
    { id: 'conversation', label: t(compact ? 'workspaces.backToChat' : 'commands.toggleConversation'), icon: <PanelRight size={15} aria-hidden="true" />, run: actions.toggleConversation },
    { id: 'new-conversation', label: t('commands.newConversation'), icon: <MessageSquarePlus size={15} aria-hidden="true" />, run: actions.newConversation },
  ].filter(action => !needle || action.label.toLowerCase().includes(needle));
  const otherWorkspaces = workspaces.filter(item => item.id !== workspaceId
    && (!needle || item.name.toLowerCase().includes(needle)));
  const papers = files?.filter(file => file.marker?.type === 'paper') ?? [];
  const others = files?.filter(file => file.marker?.type !== 'paper') ?? [];
  const close = (run: () => void) => () => { onDismiss(); run(); };

  return <Command.Dialog open onOpenChange={value => { if (!value) onDismiss(); }} shouldFilter={false} label={t('commands.open')}
    overlayClassName="dialog-overlay" contentClassName="command-palette">
    <div className="command-search">
      <Search size={18} aria-hidden="true" />
      <Command.Input value={query} onValueChange={setQuery} placeholder={t('commands.placeholder')} className="command-input" />
      <button type="button" className="icon-button" aria-label={t('common.close')} onClick={onDismiss}><X size={16} aria-hidden="true" /></button>
    </div>
    <Command.List className="command-list">
      {error && <p role="alert" className="error-message">{error}</p>}
      {!error && <Command.Empty className="command-empty">{files === null ? t('common.loading') : t('commands.empty')}</Command.Empty>}
      {papers.length > 0 && <Command.Group heading={t('commands.papers')}>
        {papers.map(file => <Command.Item key={file.path} value={`paper:${file.path}`}
          onSelect={close(() => onOpenFile(file.marker?.main ?? file.path))}>
          <BookOpen size={15} aria-hidden="true" /><span>{file.marker?.title || file.name}</span><small>{file.path}</small>
        </Command.Item>)}
      </Command.Group>}
      {others.length > 0 && <Command.Group heading={t('commands.files')}>
        {others.slice(0, 50).map(file => <Command.Item key={file.path} value={`file:${file.path}`}
          disabled={file.kind === 'directory'} onSelect={close(() => onOpenFile(file.path))}>
          {file.kind === 'directory' ? <Folder size={15} aria-hidden="true" /> : <FileText size={15} aria-hidden="true" />}<span>{file.name}</span><small>{file.path}</small>
        </Command.Item>)}
      </Command.Group>}
      {commands.length > 0 && <Command.Group heading={t('commands.actions')}>
        {commands.map(action => <Command.Item key={action.id} value={`action:${action.id}`} onSelect={close(action.run)}>
          {action.icon}<span>{action.label}</span>
        </Command.Item>)}
      </Command.Group>}
      {otherWorkspaces.length > 0 && <Command.Group heading={t('commands.workspaces')}>
        {otherWorkspaces.map(item => <Command.Item key={item.id} value={`workspace:${item.id}`}
          onSelect={close(() => router.push(`/workspaces/${item.id}`))}>
          <Layers2 size={15} aria-hidden="true" /><span>{item.name}</span>
        </Command.Item>)}
      </Command.Group>}
    </Command.List>
  </Command.Dialog>;
}
