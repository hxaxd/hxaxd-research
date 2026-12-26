'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { QuoteSelectionActions } from '@/app/conversations/components/QuoteSelectionActions';
import type { ReadingContext, TextQuote } from '@/app/files/schema';

export function DocumentSelection({ reading, onQuote, children }: {
  reading: ReadingContext;
  onQuote: (quote: TextQuote) => Promise<void>;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const current = useRef<{ doc: Document; selection: Selection; quote: TextQuote } | null>(null);
  const [quote, setQuote] = useState<TextQuote | null>(null);
  const clearQuote = useCallback(() => {
    if (!current.current) return;
    current.current = null;
    setQuote(null);
  }, []);
  const dismissQuote = useCallback(() => {
    current.current?.selection.removeAllRanges();
    clearQuote();
  }, [clearQuote]);
  const { path, mode } = reading;
  useEffect(() => {
    const element = root.current!;
    let unbindFrame: (() => void) | undefined;
    function observe(doc: Document, content: HTMLElement) {
      const update = () => {
        const selection = doc.getSelection();
        const previous = current.current;
        if (!selection?.rangeCount || selection.isCollapsed ||
          !content.contains(selection.anchorNode) || !content.contains(selection.focusNode)) {
          if (previous?.doc === doc) clearQuote();
          return;
        }
        const node = selection.getRangeAt(0).startContainer;
        const parent = node.nodeType === Node.ELEMENT_NODE ? node as Element : node.parentElement;
        const text = parent?.closest('button, input, textarea, select, .pdf-toolbar, .selection-actions')
          ? '' : selection.toString().trim();
        if (!text) {
          if (previous?.doc === doc) clearQuote();
          return;
        }
        const pageNumber = parent?.closest<HTMLElement>('.page[data-page-number]')?.dataset.pageNumber;
        const page = pageNumber ? Number(pageNumber) : undefined;
        if (previous?.doc === doc && previous.quote.text === text && previous.quote.page === page) return;
        const quote = { path, ...(mode ? { mode } : {}), ...(page === undefined ? {} : { page }), text };
        current.current = { doc, selection, quote };
        setQuote(quote);
      };
      doc.addEventListener('selectionchange', update);
      doc.addEventListener('pointerup', update);
      update();
      return () => {
        doc.removeEventListener('selectionchange', update);
        doc.removeEventListener('pointerup', update);
      };
    }
    const unbind = observe(document, element);
    function loaded(event?: Event) {
      const frame = element.querySelector('iframe');
      if (event && event.target !== frame) return;
      unbindFrame?.();
      unbindFrame = undefined;
      clearQuote();
      // The browser blocks access to frames from other sites.
      try {
        const doc = frame?.contentDocument;
        if (doc?.body) unbindFrame = observe(doc, doc.body);
      } catch {
        unbindFrame = undefined;
      }
    }
    function clearOutside(event: PointerEvent) {
      if (current.current && !element.contains(event.target as Node)) dismissQuote();
    }
    document.addEventListener('pointerdown', clearOutside);
    element.addEventListener('load', loaded, true);
    loaded();
    return () => {
      unbind();
      unbindFrame?.();
      document.removeEventListener('pointerdown', clearOutside);
      element.removeEventListener('load', loaded, true);
    };
  }, [path, mode, clearQuote, dismissQuote]);

  return <div className="resource-body" ref={root}>
    {children}
    {quote && <QuoteSelectionActions text={quote.text} onClear={dismissQuote}
      onAttach={async () => { await onQuote(quote); if (current.current?.quote === quote) dismissQuote(); }} />}
  </div>;
}
