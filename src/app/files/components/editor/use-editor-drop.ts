import { useEffect, useState, type DragEvent } from 'react';

import type { EditorGroup, EditorGroupId } from '../../editor-layout';
import { materialDocument, startWorkspaceDrag, workspaceDrag } from '../../workspace-drag';

export type PlaceEditorTab = (from: EditorGroupId, path: string, to: EditorGroupId, index?: number, splitRight?: boolean) => void;
type Zone = 'pane' | 'split-right';
type Edge = 'before' | 'after';

export function useEditorDrop({ id, group, split, onPlaceTab, onDropFile }: {
  id: EditorGroupId; group: EditorGroup; split: boolean; onPlaceTab: PlaceEditorTab;
  onDropFile: (path: string, to: EditorGroupId) => void;
}) {
  const [zone, setZone] = useState<Zone | null>(null);
  const [edge, setEdge] = useState<{ index: number; side: Edge } | null>(null);
  const clear = () => { setZone(null); setEdge(null); };
  useEffect(() => {
    window.addEventListener('dragend', clear);
    window.addEventListener('drop', clear);
    return () => { window.removeEventListener('dragend', clear); window.removeEventListener('drop', clear); };
  }, []);

  function paneZone(event: DragEvent<HTMLElement>): Zone {
    const rect = event.currentTarget.getBoundingClientRect();
    return !split && event.clientX >= rect.left + 0.65 * rect.width ? 'split-right' : 'pane';
  }
  function tabSide(event: DragEvent<HTMLElement>): Edge {
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientX < rect.left + rect.width / 2 ? 'before' : 'after';
  }
  const pane = {
    onDragOver(event: DragEvent<HTMLElement>) {
      const drag = workspaceDrag(event.dataTransfer);
      if (!drag || (drag.type === 'material' && !materialDocument(drag.item))) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = drag.type === 'tab' ? 'move' : 'copy';
      setEdge(null);
      setZone(paneZone(event));
    },
    onDragLeave(event: DragEvent<HTMLElement>) {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) clear();
    },
    onDrop(event: DragEvent<HTMLElement>) {
      const drag = workspaceDrag(event.dataTransfer, true);
      clear();
      if (!drag) return;
      const splitRight = paneZone(event) === 'split-right';
      const to = splitRight ? 'secondary' : id;
      if (drag.type === 'tab') {
        event.preventDefault();
        onPlaceTab(drag.item.group, drag.item.path, to, undefined, splitRight);
      } else {
        const path = materialDocument(drag.item);
        if (path) { event.preventDefault(); onDropFile(path, to); }
      }
    },
  };
  const tab = (path: string, index: number) => ({
    draggable: true,
    'data-drop-edge': edge?.index === index ? edge.side : undefined,
    onDragStart(event: DragEvent<HTMLDivElement>) {
      if (!window.matchMedia('(pointer: fine)').matches || (event.target as Element).closest('.icon-button')) {
        event.preventDefault();
        return;
      }
      startWorkspaceDrag(event.dataTransfer, { type: 'tab', item: { group: id, path } });
    },
    onDragOver(event: DragEvent<HTMLDivElement>) {
      if (workspaceDrag(event.dataTransfer)?.type !== 'tab') return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      setZone(null);
      const side = tabSide(event);
      setEdge(previous => previous?.index === index && previous.side === side ? previous : { index, side });
    },
    onDrop(event: DragEvent<HTMLDivElement>) {
      const drag = workspaceDrag(event.dataTransfer, true);
      if (drag?.type !== 'tab') return;
      event.preventDefault();
      event.stopPropagation();
      clear();
      const boundary = index + Number(tabSide(event) === 'after');
      const removed = group.tabs.findIndex(item => item.path === drag.item.path);
      onPlaceTab(drag.item.group, drag.item.path, id, boundary - Number(removed >= 0 && removed < boundary));
    },
  });
  return { zone, pane, tab };
}
