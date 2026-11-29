'use client';

import './FilePreview.css';


import { useTranslations } from 'use-intl';
import * as Menu from '@radix-ui/react-dropdown-menu';

import {
  Download,
  Ellipsis,
  File,
  FileText,
  FolderOpen,
} from 'lucide-react';
import { memo, useCallback, useState } from 'react';
import type { ImageClip, PdfPageRequest, ReadingContext, ViewMode, TextQuote } from '../schema';

import { PdfViewer } from './PdfViewer';
import { TextPreview } from './TextPreview';
import { DocumentSelection } from './DocumentSelection';
import { ImagePreview } from './ImagePreview';
import { HtmlPreview } from './HtmlPreview';
import { FileMenuItems } from './FileMenuItems';
import { FileTypeIcon } from '../file-icon';

const textExtensions = new Set([
  'tex',
  'bib',
  'md',
  'txt',
  'json',
  'csv',
  'ts',
  'tsx',
  'js',
  'py',
  'yaml',
  'yml',
  'toml',
  'xml',
  'log',
  'sh',
  'css',
  'r',
  'jl',
]);
const imageExtensions = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif']);

export const FilePreview = memo(function FilePreview({
  workspaceId,
  path,
  revision,
  onPageChange,
  onBrowse,
  onFocus,
  onReload,
  onOpenBeside,
  onCloseSplit,
  initialPage,
  mode,
  pageRequest,
  onOpenDocument,
  onCapture,
  onQuote,
}: {
  workspaceId: string;
  path: string | null;
  revision: number;
  onPageChange: (page: number, request?: PdfPageRequest) => void;
  onBrowse: () => void;
  onFocus: () => void;
  onReload: () => void;
  onOpenBeside?: () => void;
  onCloseSplit?: () => void;
  initialPage?: number;
  mode: ViewMode;
  pageRequest: PdfPageRequest | null;
  onOpenDocument: (target: ReadingContext) => void;
  onCapture: (clip: ImageClip) => Promise<void>;
  onQuote: (quote: TextQuote) => Promise<void>;
}) {
  const t = useTranslations();
  const [textPath, setTextPath] = useState<string | null>(null);
  const capturePdf = useCallback((clip: Omit<ImageClip, 'path'>) => onCapture({ ...clip, path: path! }), [onCapture, path]);
  if (!path) return (
    <div className="reader-empty">
      <div className="reader-mark" aria-hidden="true" />
      <h2>{t('files.noneOpen')}</h2>
      <button type="button" className="button secondary" onClick={onBrowse}>
        <FolderOpen size={16} aria-hidden="true" />
        {t('files.browse')}
      </button>
    </div>
  );

  const name = path.split('/').pop()!;
  const extension = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
  const url = `/api/workspaces/${workspaceId}/file?path=${encodeURIComponent(path)}`;
  const markdown = ['md', 'markdown'].includes(extension);
  const html = ['html', 'htm'].includes(extension);
  const previewUrl = `/api/workspaces/${workspaceId}/preview/${path.split('/').map(encodeURIComponent).join('/')}`;
  return (
    <DocumentSelection key={`${path}:${mode}:${revision}`}
      reading={{ path, ...((markdown || html) ? { mode } : {}) }} onQuote={onQuote}>
      {extension === 'pdf' ? (
        <PdfViewer url={url} name={name} onPageChange={onPageChange} pageRequest={pageRequest?.path === path ? pageRequest : null}
          onCapture={capturePdf} initialPage={initialPage} onReload={onReload} onOpenBeside={onOpenBeside} onCloseSplit={onCloseSplit} />
      ) : html && mode === 'preview' ? (
        <HtmlPreview url={`${previewUrl}?revision=${revision}`} workspaceId={workspaceId} onOpenDocument={onOpenDocument} onFocus={onFocus} />
      ) : markdown && mode === 'preview' ? (
        <TextPreview url={url} workspaceId={workspaceId} path={path} onOpenDocument={onOpenDocument} />
      ) : html || markdown || textExtensions.has(extension) || textPath === path ? (
        <TextPreview url={url} />
      ) : imageExtensions.has(extension) ? (
        <ImagePreview url={`${url}&revision=${revision}`} path={path} onCapture={onCapture} />
      ) : (
        <div className="reader-empty">
          <File size={36} aria-hidden="true" />
          <h2>{name}</h2>
          <p>{t('files.unsupported')}</p>
          <button type="button" className="button secondary" onClick={() => setTextPath(path)}>
            <FileText size={17} aria-hidden="true" />
            {t('files.asText')}
          </button>
          <a href={`${url}&download=1`} className="button secondary">
            <Download size={17} aria-hidden="true" />
            {t('files.download')}
          </a>
        </div>
      )}
    </DocumentSelection>
  );
});

type HeadingProps = {
  workspaceId: string;
  path: string | null;
  mode: ViewMode;
  onModeChange: (mode: ViewMode) => void;
  onReload: () => void;
  toolbarRef: (element: HTMLDivElement | null) => void;
  onOpenBeside?: () => void;
  onCloseSplit?: () => void;
};

export function FilePreviewHeader(props: HeadingProps) {
  const { path } = props;
  const name = path?.split('/').pop();
  return <div className="reader-heading" hidden={!path}>
    <FileTypeIcon name={name ?? ''} className="reader-file-icon" size={15} />
    <span className="reader-title" title={path ?? undefined}>{name}</span>
    <FilePreviewControls {...props} />
  </div>;
}

export function FilePreviewControls({ workspaceId, path, mode, onModeChange, onReload, toolbarRef, onOpenBeside, onCloseSplit }: HeadingProps) {
  const t = useTranslations();
  return <>
    {/\.(md|markdown|html?)$/i.test(path ?? '') && <div className="preview-modes" role="group" aria-label={t('files.viewMode')}>
      <button type="button" aria-pressed={mode === 'preview'} onClick={() => onModeChange('preview')}>{t('files.preview')}</button>
      <button type="button" aria-pressed={mode === 'source'} onClick={() => onModeChange('source')}>{t('files.source')}</button>
    </div>}
    <div className="reader-tools" ref={toolbarRef} />
    {path && !/\.pdf$/i.test(path) && <Menu.Root modal={false}>
      <Menu.Trigger className="icon-button" aria-label={t('files.actions')} title={t('files.actions')}>
        <Ellipsis size={18} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu-surface" align="end" sideOffset={6}>
          <Menu.Label className="menu-label file-menu-name">{path}</Menu.Label>
          <FileMenuItems url={`/api/workspaces/${workspaceId}/file?path=${encodeURIComponent(path)}`} onReload={onReload}
            onOpenBeside={onOpenBeside} onCloseSplit={onCloseSplit} />
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>}
  </>;
}
