'use client';

import './PdfViewer.css';

import { clsx } from 'clsx';
import { FileText } from 'lucide-react';
import type { PDFDocumentLoadingTask } from 'pdfjs-dist';
import type { PDFViewer as Viewer, PDFLinkService } from 'pdfjs-dist/web/pdf_viewer.mjs';
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react';
import { useTranslations } from 'use-intl';

import type { ImageClip, PdfPageRequest } from '../../schema';
import { pdfDarkFilter } from './download-dark-pdf';
import { PdfOutline, type Outline } from './PdfOutline';
import { PdfRegionSelection } from './PdfRegionSelection';
import { PdfToolbar } from './PdfToolbar';
import { usePdfAppearance } from './use-pdf-appearance';

type Engine = { viewer: Viewer; links: PDFLinkService };

export function PdfViewer({ url, name, onPageChange, pageRequest, initialPage, onCapture, onReload, onOpenBeside, onCloseSplit }: {
  url: string;
  name: string;
  onPageChange: (page: number, request?: PdfPageRequest) => void;
  pageRequest: PdfPageRequest | null;
  initialPage?: number;
  onOpenBeside?: () => void;
  onCloseSplit?: () => void;
  onCapture: (clip: Omit<ImageClip, 'path'>) => Promise<void>;
  onReload: () => void;
}) {
  const t = useTranslations();
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [scale, setScale] = useState('page-width');
  const [mode, setMode] = useState('continuous');
  const [outline, setOutline] = useState<Outline | null>(null);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [error, setError] = useState('');
  const [selecting, setSelecting] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const { colorMode, inverted, changeColors, exporting, exportError, exportDarkPdf } =
    usePdfAppearance(name, () => engine.current?.viewer.pdfDocument);
  const pageKey = `research-pdf-page:${url}`;
  const currentPosition = useEffectEvent(() => ({ request: pageRequest, initialPage }));
  const reportPage = useEffectEvent((pageNumber: number, request?: PdfPageRequest) => {
    setPage(pageNumber);
    try {
      localStorage.setItem(pageKey, String(pageNumber));
    } catch {}
    onPageChange(pageNumber, request);
  });

  useEffect(() => {
    const controller = new AbortController();
    const pageHost = pages.current!;
    let task: PDFDocumentLoadingTask | undefined;
    let observer: ResizeObserver | undefined;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    let ready = false;
    void (async () => {
      const library = await import('pdfjs-dist');
      const { PDFViewer, PDFLinkService, EventBus, ScrollMode } = await import('pdfjs-dist/web/pdf_viewer.mjs');
      if (controller.signal.aborted) return;
      const container = scroll.current!;
      setCount(0);
      setError('');
      setOutline(null);
      container.scrollTop = 0;
      library.GlobalWorkerOptions.workerSrc = '/pdf-assets/pdf.worker.min.mjs';
      const eventBus = new EventBus();
      const links = new PDFLinkService({ eventBus, externalLinkTarget: 2, ignoreDestinationZoom: true });
      const options = {
        container, viewer: pageHost, eventBus, linkService: links,
        annotationMode: library.AnnotationMode.ENABLE, abortSignal: controller.signal,
      };
      const viewer = new PDFViewer(options);
      links.setViewer(viewer);
      engine.current = { viewer, links };
      eventBus.on('pagesinit', () => {
        const { request, initialPage } = currentPosition();
        let savedPage = initialPage ?? 1;
        if (!request && initialPage === undefined) {
          try {
            const saved = Number(localStorage.getItem(pageKey));
            if (Number.isSafeInteger(saved) && saved > 0) savedPage = saved;
          } catch {}
        }
        const savedMode = localStorage.getItem('research-pdf-mode') ?? 'continuous';
        setMode(savedMode);
        viewer.scrollMode = savedMode === 'page' ? ScrollMode.PAGE : ScrollMode.VERTICAL;
        viewer.currentScaleValue = 'page-width';
        setCount(viewer.pagesCount);
        viewer.currentPageNumber = Math.min(request?.page ?? savedPage, viewer.pagesCount);
        ready = true;
        reportPage(viewer.currentPageNumber, request ?? undefined);
      });
      eventBus.on('pagechanging', ({ pageNumber }: { pageNumber: number }) => {
        if (ready && !controller.signal.aborted) reportPage(pageNumber);
      });
      eventBus.on('scalechanging', ({ scale, presetValue }: { scale: number; presetValue?: string }) => {
        setScale(presetValue || String(Math.round(scale * 100)));
      });
      eventBus.on('pagerendered', ({ error }: { error?: Error }) => {
        if (error && !/RenderingCancelled|cancelled|Transport destroyed|pdfPage is not loaded/i.test(error.message))
          setError(error.message);
      });
      observer = new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          if (!viewer.pdfDocument || !container.clientWidth) return;
          if (['page-width', 'page-fit'].includes(viewer.currentScaleValue))
            viewer.currentScaleValue = viewer.currentScaleValue;
          viewer.update();
        }, 100);
      });
      observer.observe(container);
      let wheelTime = 0;
      container.addEventListener('wheel', (event) => {
        if (event.ctrlKey || viewer.scrollMode !== ScrollMode.PAGE) return;
        const down = event.deltaY > 0;
        const atEdge = down
          ? container.scrollTop + container.clientHeight >= container.scrollHeight - 2
          : container.scrollTop <= 1;
        if (!atEdge || !event.deltaY) return;
        event.preventDefault();
        const now = performance.now();
        if (now - wheelTime < 350) return;
        const next = viewer.currentPageNumber + (down ? 1 : -1);
        if (next < 1 || next > viewer.pagesCount) return;
        wheelTime = now;
        viewer.currentPageNumber = next;
        if (!down) container.scrollTop = container.scrollHeight;
      }, { passive: false, signal: controller.signal });
      task = library.getDocument({ url, cMapUrl: '/pdf-assets/cmaps/', cMapPacked: true, disableAutoFetch: true,
        standardFontDataUrl: '/pdf-assets/standard_fonts/', wasmUrl: '/pdf-assets/wasm/' });
      const pdf = await task.promise;
      if (controller.signal.aborted) return;
      links.setDocument(pdf);
      viewer.setDocument(pdf);
      const headings = await pdf.getOutline();
      if (!controller.signal.aborted) setOutline(headings ?? []);
    })().catch((error: Error) => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => {
      controller.abort();
      observer?.disconnect();
      clearTimeout(resizeTimer);
      const current = engine.current;
      engine.current = null;
      // An aborted viewer can already be disposed while its remaining renders settle.
      try {
        current?.viewer.cleanup();
        current?.links.setDocument(null);
        current?.viewer.setDocument(null!);
      } catch {}
      pageHost.replaceChildren();
      if (!task) return;
      const loading = task;
      void (async () => {
        // Pending page requests still need the PDF connection.
        await Promise.race([
          loading.promise.catch(() => undefined),
          new Promise(resolve => setTimeout(resolve, 1500)),
        ]);
        await new Promise(resolve => setTimeout(resolve, 400));
        try {
          await loading.destroy();
        } catch {}
      })();
    };
  }, [url, pageKey]);

  useEffect(() => {
    const viewer = engine.current?.viewer;
    if (!pageRequest || !viewer?.pagesCount) return;
    viewer.scrollPageIntoView({ pageNumber: Math.min(pageRequest.page, viewer.pagesCount) });
    reportPage(viewer.currentPageNumber, pageRequest);
  }, [pageRequest]);

  function jumpTo(next: number) {
    engine.current!.viewer.currentPageNumber = Math.max(1, Math.min(count, next));
  }
  function changeMode(next: string) {
    setMode(next);
    localStorage.setItem('research-pdf-mode', next);
    engine.current!.viewer.scrollMode = next === 'page' ? 3 : 0;
  }
  function changeScale(next: string) {
    engine.current!.viewer.currentScaleValue = ['page-width', 'page-fit'].includes(next) ? next : String(Number(next) / 100);
  }
  function startCapture() {
    setOutlineOpen(false);
    setSelecting(true);
  }

  return (
    <div className={clsx('pdf-viewer', `pdf-mode-${mode}`, inverted && 'pdf-inverted')}
      style={{ '--pdf-dark-filter': pdfDarkFilter } as CSSProperties}>
      <PdfToolbar url={url} page={page} count={count} mode={mode} scale={scale} colorMode={colorMode}
        outlineOpen={outlineOpen} selecting={selecting} exporting={exporting} jumpTo={jumpTo} changeMode={changeMode}
        changeScale={changeScale} changeColors={changeColors} startCapture={startCapture}
        onToggleOutline={() => setOutlineOpen(value => !value)} onZoomOut={() => engine.current!.viewer.decreaseScale()}
        onZoomIn={() => engine.current!.viewer.increaseScale()} onDownload={inverted || exporting ? exportDarkPdf : undefined}
        onReload={onReload} onOpenBeside={onOpenBeside} onCloseSplit={onCloseSplit} />
      <div className="pdf-stage">
        {outlineOpen && <PdfOutline outline={outline} onClose={() => setOutlineOpen(false)} onNavigate={dest => {
          void engine.current!.links.goToDestination(dest).catch((error: Error) => setError(error.message));
          setOutlineOpen(false);
        }} />}
        <div className="pdf-scroll" ref={scroll} inert={selecting} tabIndex={0} aria-label={t('files.pdfPages')} onKeyDown={event => {
          if (!count || !['PageDown', 'PageUp', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          jumpTo(event.key === 'Home' ? 1 : event.key === 'End' ? count : page + (event.key === 'PageDown' ? 1 : -1));
        }}>
          <div className="pdfViewer" ref={pages} />
        </div>
        {!count && !error && <div className="pdf-loading" role="status"><FileText size={28} aria-hidden="true" /><span>{t('files.pdfLoading')}</span></div>}
        {exporting && <p role="status" className="pdf-download-status">{t('files.pdfExporting')}</p>}
        {exportError && <p role="alert" className="pdf-download-status error-message">{t('files.pdfExportFailed')}</p>}
        {error && <p role="alert" className="pdf-error error-message">{error}</p>}
        {selecting && <PdfRegionSelection getPage={page => engine.current!.viewer.pdfDocument!.getPage(page)} scroll={scroll} onCapture={onCapture} onClose={() => setSelecting(false)} />}
      </div>
    </div>
  );
}
