import { useLayoutEffect, useRef, useState } from 'react';

export function useReaderViewport({ split, compact, file, comparison }: {
  split: boolean;
  compact: boolean;
  file: string | null;
  comparison?: string;
}) {
  const readerRef = useRef<HTMLElement>(null);
  const [wide, setWide] = useState(true);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWide(entry.contentRect.width >= 640));
    observer.observe(readerRef.current!);
    return () => observer.disconnect();
  }, []);
  const sideBySide = split && !compact && wide;
  const stacked = split && !sideBySide;
  const deferReaderResize = /\.pdf$/i.test(file ?? '') || (sideBySide && /\.pdf$/i.test(comparison ?? ''));
  return { readerRef, sideBySide, stacked, deferReaderResize };
}
