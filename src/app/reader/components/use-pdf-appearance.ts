import type { PDFDocumentProxy } from 'pdfjs-dist';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { readPreference } from '@/app/settings/browser-preferences';
import { useAppliedColorMode } from '@/app/settings/components/use-appearance';
import { downloadDarkPdf } from './download-dark-pdf';

function subscribeColors(listener: () => void) {
  window.addEventListener('research-pdf-colors', listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener('research-pdf-colors', listener);
    window.removeEventListener('storage', listener);
  };
}

export function usePdfAppearance(name: string, getDocument: () => PDFDocumentProxy | null | undefined) {
  const resolvedMode = useAppliedColorMode();
  const colors = useSyncExternalStore(subscribeColors, () => readPreference('research-pdf-colors'), () => null);
  const [exportError, setExportError] = useState(false);
  const [exporting, setExporting] = useState(false);
  const exportTask = useRef<AbortController | null>(null);
  const colorMode: 'light' | 'dark' | 'appearance' = colors === 'light' || colors === 'dark' ? colors : 'appearance';
  const inverted = (colorMode === 'appearance' ? resolvedMode : colorMode) === 'dark';

  async function exportDarkPdf() {
    const source = getDocument();
    if (!source || exportTask.current) return;
    const task = new AbortController();
    exportTask.current = task;
    setExportError(false);
    setExporting(true);
    try {
      await downloadDarkPdf(source, name, task.signal);
    } catch {
      if (!task.signal.aborted) setExportError(true);
    } finally {
      exportTask.current = null;
      if (!task.signal.aborted) setExporting(false);
    }
  }

  useEffect(() => () => exportTask.current?.abort(), []);

  function changeColors(next: string) {
    if (next === 'appearance') localStorage.removeItem('research-pdf-colors');
    else localStorage.setItem('research-pdf-colors', next);
    window.dispatchEvent(new Event('research-pdf-colors'));
  }
  return { colorMode, inverted, changeColors, exporting, exportError, exportDarkPdf };
}
