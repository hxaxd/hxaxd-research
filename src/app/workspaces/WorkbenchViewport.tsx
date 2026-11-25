'use client';

import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export const minimumPanelWidth = { materials: 240, reader: 320, conversation: 300 };
export type Viewport = { width: number; compact: boolean };
const ViewportContext = createContext<Viewport | null>(null);

export function WorkbenchViewport({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport | null>(null);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      setViewport(current => current?.width === width ? current : {
        width,
        compact: width < minimumPanelWidth.reader + minimumPanelWidth.conversation,
      });
    });
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const style = document.documentElement.style;
    const update = () => {
      if (viewport.scale !== 1) return;
      style.setProperty('--visual-height', viewport.height + 'px');
      style.setProperty('--visual-top', viewport.offsetTop + 'px');
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      style.removeProperty('--visual-height');
      style.removeProperty('--visual-top');
    };
  }, []);
  return <ViewportContext.Provider value={viewport}>
    <div className="workbench-viewport" ref={frame}>{children}</div>
  </ViewportContext.Provider>;
}

export function useWorkbenchViewport() {
  return useContext(ViewportContext);
}
