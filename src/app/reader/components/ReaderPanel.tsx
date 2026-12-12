import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import type { ImageClip, TextQuote } from '@/app/files/schema';
import { editorGroups } from '../editor-layout';
import type { Editor } from '../use-editor';
import { EditorDivider, splitColumns } from './EditorDivider';
import type { EditorLaunchActions } from './EditorLaunchpad';
import { EditorPane } from './EditorPane';

export function ReaderPanel({ workspaceId, editor, compact, hidden, mobileTools, leading, trailing, children,
  revisions, listRevision, launch, onReload, onRevealInTree, onToggleFocus, onCapture, onQuote }: {
  workspaceId: string;
  editor: Editor;
  compact: boolean;
  hidden: boolean;
  mobileTools: HTMLElement | null;
  leading?: ReactNode;
  trailing?: ReactNode;
  children?: ReactNode;
  revisions: Record<string, number>;
  listRevision: number;
  launch: EditorLaunchActions;
  onReload: (path: string) => void;
  onRevealInTree: (path: string) => void;
  onToggleFocus?: () => void;
  onCapture: (clip: ImageClip) => Promise<void>;
  onQuote: (quote: TextQuote) => Promise<void>;
}) {
  const t = useTranslations();
  const { editors, split, reading, secondaryReading } = editor;
  const readerRef = useRef<HTMLElement>(null);
  const [wide, setWide] = useState(true);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWide(entry.contentRect.width >= 640));
    observer.observe(readerRef.current!);
    return () => observer.disconnect();
  }, []);
  const sideBySide = split && !compact && wide;
  const stacked = split && !sideBySide;
  const deferReaderResize = /\.pdf$/i.test(reading?.path ?? '') || (sideBySide && /\.pdf$/i.test(secondaryReading?.path ?? ''));
  const first = stacked ? editors.activeGroup : 'primary';
  const last = sideBySide ? 'secondary' : first;
  return <section ref={readerRef} className="reader-panel" id="reader-panel" tabIndex={-1} aria-label={t('files.reader')}
    inert={hidden} data-resize-mode={deferReaderResize ? 'deferred' : undefined}>
    <div className="editor-groups" data-split={sideBySide} style={sideBySide ? { gridTemplateColumns: splitColumns(editors.splitRatio) } : undefined}>
      {editorGroups.map(id => {
        if (id === 'secondary' && !split) return null;
        const path = editors[id].activePath;
        return <EditorPane key={id} id={id} editor={editor} workspaceId={workspaceId} compact={compact}
          stacked={stacked} mobileTools={mobileTools} leading={id === first && leading} trailing={id === last && trailing}
          revision={path ? revisions[path] ?? 0 : 0} listRevision={listRevision} launch={launch} onReload={onReload}
          onRevealInTree={onRevealInTree} onToggleFocus={onToggleFocus} onCapture={onCapture} onQuote={onQuote} />;
      })}
      {sideBySide && <EditorDivider ratio={editors.splitRatio} onResize={editor.setRatio} />}
    </div>
    {children}
  </section>;
}
