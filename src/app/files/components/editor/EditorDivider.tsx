import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { useTranslations } from 'use-intl';
import { clampSplitRatio } from '../../editor-layout';

export function splitColumns(ratio: number) {
  return `minmax(0, ${ratio}fr) 1px minmax(0, ${1 - ratio}fr)`;
}

export function EditorDivider({ ratio, onResize }: { ratio: number; onResize: (ratio: number) => void }) {
  const t = useTranslations();
  const divider = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const grid = divider.current!.parentElement!;
    return () => { delete grid.dataset.layoutMoving; };
  }, []);
  const drag = useRef<{ id: number; left: number; width: number; ratio: number } | null>(null);
  function finish(event: PointerEvent<HTMLDivElement>, commit: boolean) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    const grid = event.currentTarget.parentElement!;
    delete grid.dataset.layoutMoving;
    grid.style.gridTemplateColumns = splitColumns(ratio);
    if (commit) onResize(current.ratio);
  }
  return <div ref={divider} className="editor-divider" role="separator" aria-orientation="vertical" aria-label={t('files.resizeSplit')}
    aria-valuemin={25} aria-valuemax={75} aria-valuenow={Math.round(ratio * 100)} tabIndex={0}
    onPointerDown={event => {
      if (event.button !== 0 || drag.current) return;
      const grid = event.currentTarget.parentElement!;
      const { left, width } = grid.getBoundingClientRect();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { id: event.pointerId, left, width, ratio };
      grid.dataset.layoutMoving = 'true';
    }} onPointerMove={event => {
      const current = drag.current;
      if (!current || current.id !== event.pointerId) return;
      current.ratio = clampSplitRatio((event.clientX - current.left) / current.width);
      event.currentTarget.parentElement!.style.gridTemplateColumns = splitColumns(current.ratio);
    }} onPointerUp={event => finish(event, true)} onPointerCancel={event => finish(event, false)}
    onLostPointerCapture={event => finish(event, false)}
    onDoubleClick={() => onResize(0.5)} onKeyDown={event => {
      const next = { ArrowLeft: ratio - 0.05, ArrowRight: ratio + 0.05, Home: 0.25, End: 0.75 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      onResize(clampSplitRatio(next));
    }} />;
}
