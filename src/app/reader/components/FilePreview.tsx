'use client';

import './FilePreview.css';

import { useTranslations } from 'use-intl';
import * as Menu from '@radix-ui/react-dropdown-menu';

import {
  Download,
  Ellipsis,
  File,
  FileText,
  Pencil,
} from 'lucide-react';
import { memo, useCallback, useEffect, useEffectEvent, useState, type ReactNode, type Ref } from 'react';
import { toast } from 'sonner';
import { requestJson } from '@/shared/http/request-json';
import type { ImageClip, PdfPageRequest, ReadingContext, ViewMode, TextQuote, TextFile } from '@/app/files/schema';

import { PdfViewer } from './PdfViewer';
import { documentReading, hasSourceView } from '../workspace-link';
import { TablePreview } from './TablePreview';
import { TextPreview } from './TextPreview';
import { DocumentSelection } from './DocumentSelection';
import { ImagePreview } from './ImagePreview';
import { HtmlPreview } from './HtmlPreview';
import { EditorLaunchpad, type EditorLaunchActions } from './EditorLaunchpad';
import { FileMenuItems } from './FileMenuItems';
import { FileTypeIcon } from '@/app/files/file-icon';
import { ReaderToolbar } from './ReaderToolbar';
import { readEditorFile, TextEditor, type TextEditHandle } from './TextEditor';

const textExtensions = new Set([
  'tex',
  'bib',
  'txt',
  'json',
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
  launch,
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
  editRef,
  onDirtyChange,
  guardExit,
}: {
  workspaceId: string;
  path: string | null;
  revision: number;
  onPageChange: (page: number, request?: PdfPageRequest) => void;
  launch: EditorLaunchActions;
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
  editRef: Ref<TextEditHandle>;
  onDirtyChange: (dirty: boolean) => void;
  guardExit: (exit: () => void) => void;
}) {
  const t = useTranslations();
  const [asText, setAsText] = useState(false);
  const [editFile, setEditFile] = useState<{ file: TextFile; revision: number } | null>(null);
  const exit = useCallback(() => setEditFile(null), []);
  const capturePdf = useCallback((clip: Omit<ImageClip, 'path'>) => onCapture({ ...clip, path: path! }), [onCapture, path]);
  if (!path) return <EditorLaunchpad {...launch} onOpen={path => onOpenDocument({ path })} />;

  const name = path.split('/').pop()!;
  const extension = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
  const url = `/api/workspaces/${workspaceId}/file?path=${encodeURIComponent(path)}`;
  const markdown = extension === 'md' || extension === 'markdown';
  const delimited = extension === 'csv' || extension === 'tsv';
  const html = extension === 'html' || extension === 'htm';
  const previewUrl = `/api/workspaces/${workspaceId}/preview/${path.split('/').map(encodeURIComponent).join('/')}`;
  if (editFile) return <TextEditor url={url} initial={editFile.file} initialRevision={editFile.revision} revision={revision}
    editRef={editRef} onDirtyChange={onDirtyChange} onExit={exit} onRequestExit={() => guardExit(exit)} />;
  return (
    <DocumentSelection key={`${path}:${mode}:${revision}`}
      reading={documentReading({ path, mode })} onQuote={onQuote}>
      {extension === 'pdf' ? (
        <PdfViewer url={url} name={name} onPageChange={onPageChange} pageRequest={pageRequest?.path === path ? pageRequest : null}
          onCapture={capturePdf} initialPage={initialPage} onReload={onReload} onOpenBeside={onOpenBeside} onCloseSplit={onCloseSplit} />
      ) : imageExtensions.has(extension) ? (
        <ImagePreview url={`${url}&revision=${revision}`} path={path} onCapture={onCapture} />
      ) : (delimited && mode === 'preview') || extension === 'xlsx' || extension === 'xls' ? (
        <TablePreview url={url} name={name} extension={extension} />
      ) : hasSourceView(path) || textExtensions.has(extension) || asText ? (
        <ReadableText url={url} onEdit={file => setEditFile({ file, revision })}
          editable={!/^(?:ico|tiff?)$/.test(extension) && !/^(?:workspace\.json$|\.pi(?:\/|$))/i.test(path)}
          html={html && mode === 'preview'
            ? <HtmlPreview url={`${previewUrl}?revision=${revision}`} workspaceId={workspaceId} onOpenDocument={onOpenDocument} onFocus={onFocus} /> : undefined}
          render={file => markdown && mode === 'preview'
            ? <TextPreview file={file} workspaceId={workspaceId} path={path} onOpenDocument={onOpenDocument} />
            : <TextPreview file={file} />} />
      ) : (
        <div className="reader-empty">
          <File size={36} aria-hidden="true" />
          <h2>{name}</h2>
          <p>{t('files.unsupported')}</p>
          <button type="button" className="button secondary" onClick={() => setAsText(true)}>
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

function ReadableText({ url, html, editable, onEdit, render }: {
  url: string;
  html?: ReactNode;
  editable: boolean;
  onEdit: (file: TextFile) => void;
  render: (file: TextFile) => ReactNode;
}) {
  const t = useTranslations();
  const [file, setFile] = useState<TextFile | null>(null);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);
  const openEditor = useEffectEvent(onEdit);
  const preview = !html && !file;
  useEffect(() => {
    if (!preview && !opening) return;
    const controller = new AbortController();
    const { signal } = controller;
    const request = opening
      ? readEditorFile(url, signal)
      : requestJson<TextFile>(`${url}&format=text`, { cache: 'no-store', signal });
    void request.then(result => {
      if (signal.aborted) return;
      if (opening) openEditor(result);
      else setFile(result);
    }).catch(error => {
      if (signal.aborted) return;
      if (opening) {
        toast.error(error.message);
        setOpening(false);
      } else setError(error.message);
    });
    return () => controller.abort();
  }, [url, preview, opening]);

  function edit() {
    if (file && !file.truncated) onEdit(file);
    else setOpening(true);
  }
  return <>
    {editable && (html || file) && <ReaderToolbar>
      <button type="button" className="button secondary text-edit-button" disabled={opening} onClick={edit}>
        <Pencil size={15} aria-hidden="true" />{t('files.edit')}
      </button>
    </ReaderToolbar>}
    {html ?? (error ? <p role="alert" className="error-message">{error}</p>
      : file ? render(file) : <p className="empty-small">{t('files.textLoading')}</p>)}
  </>;
}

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
    {path && hasSourceView(path) && <div className="preview-modes" role="group" aria-label={t('files.viewMode')}>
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
