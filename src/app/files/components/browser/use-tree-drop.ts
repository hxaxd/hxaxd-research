import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';

import { materialDestination, workspaceDrag } from '../../workspace-drag';

export type MoveMaterial = (path: string, to: string, kind: 'move' | 'rename') => Promise<boolean>;

export function useTreeDrop(directory: string, move: MoveMaterial, expand?: () => void) {
  const [target, setTarget] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTimer = useCallback(() => { if (timer.current !== null) clearTimeout(timer.current); timer.current = null; }, []);
  const clear = useCallback(() => { stopTimer(); setTarget(false); }, [stopTimer]);
  useEffect(() => stopTimer, [stopTimer]);
  useEffect(() => {
    if (!target) return;
    window.addEventListener('dragend', clear);
    window.addEventListener('drop', clear);
    return () => { window.removeEventListener('dragend', clear); window.removeEventListener('drop', clear); };
  }, [target, clear]);
  const hitsRow = (event: DragEvent) => !directory && (event.target as Element).closest('.file-tree-row');
  return { target, handlers: {
    onDragOver(event: DragEvent<HTMLDivElement>) {
      if (hitsRow(event) || !materialDestination(workspaceDrag(event.dataTransfer), directory)) { clear(); return; }
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      setTarget(true);
      if (expand && timer.current === null) timer.current = setTimeout(expand, 550);
    },
    onDragLeave(event: DragEvent<HTMLDivElement>) {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) clear();
    },
    onDrop(event: DragEvent<HTMLDivElement>) {
      clear();
      if (hitsRow(event)) return;
      const drag = workspaceDrag(event.dataTransfer, true);
      const to = materialDestination(drag, directory);
      if (to && drag?.type === 'material') {
        event.preventDefault();
        void move(drag.item.path, to, 'move');
      }
    },
  } };
}
