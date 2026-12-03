import './DeliverableCards.css';

import { Columns2 } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { FileTypeIcon } from '@/app/files/file-icon';
import { folderMarkerFile, type ReadingContext } from '@/app/files/schema';

import type { ChatMessage } from '../schema';
import { toolArgumentSummary } from '../tool-summary';
import { DocumentContextMenu } from './DocumentContextMenu';

export function deliverablePaths(messages: ChatMessage[], seen: Set<string>) {
  const paths: string[] = [];
  for (const message of messages) {
    if (message.pending || message.isError || (message.toolName !== 'write' && message.toolName !== 'edit')) continue;
    const path = toolArgumentSummary(message).replaceAll('\\', '/').replace(/^(?:\.\/)+/, '');
    const parts = path.toLowerCase().split('/');
    if (path.length > 2048 || /[<>:"|?*]/.test(path) || parts.some(part => !part || part === '.' || part === '..' || part === '.pi') ||
      parts.at(-1) === folderMarkerFile || path.toLowerCase() === 'workspace.json' || seen.has(path)) continue;
    seen.add(path);
    paths.push(path);
  }
  return paths;
}

export function DeliverableCards({ paths, onOpenDocument, onOpenBeside }: {
  paths: string[];
  onOpenDocument: (target: ReadingContext) => void;
  onOpenBeside?: (target: ReadingContext) => void;
}) {
  const t = useTranslations();
  if (!paths.length) return null;
  return <div className="artifact-cards" role="group" aria-label={t('conversations.deliverables')}>
    {paths.map(path => {
      const slash = path.lastIndexOf('/');
      const name = path.slice(slash + 1);
      const target = { path };
      const open = () => onOpenDocument(target);
      return <DocumentContextMenu key={path} target={target} onOpenDocument={onOpenDocument} onOpenBeside={onOpenBeside} trigger={
        <div className="artifact-card">
          <button type="button" className="artifact-open" title={path} onClick={open}>
            <FileTypeIcon name={name} size={17} />
            <span className="artifact-label"><span className="artifact-name">{name}</span>
              {slash > 0 && <span className="artifact-directory">{path.slice(0, slash)}</span>}
            </span>
          </button>
          {onOpenBeside && <button type="button" className="icon-button" aria-label={t('files.openBeside')} title={t('files.openBeside')}
            onClick={() => onOpenBeside(target)}><Columns2 size={16} aria-hidden="true" /></button>}
        </div>
      } />;
    })}
  </div>;
}
