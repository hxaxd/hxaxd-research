'use client';

import { useTranslations } from 'use-intl';
import { z } from 'zod';
import { minimumPanelWidth as minimum } from '../../WorkbenchViewport';

import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';

type Side = 'materials' | 'conversation';
type Panel = { open: boolean; width: number };
type Drag = { side: Side; pointerId: number; width: number; closing: boolean; left: number; right: number; scale: number; maximum: number };
const preferred = { materials: 248, conversation: 384 };
const key = 'research-layout';
const savedPanel = z.object({ open: z.boolean(), width: z.number().positive() }).optional().catch(undefined);
const savedLayout = z.object({ materials: savedPanel, conversation: savedPanel });

function parseLayout(saved: string | null): z.infer<typeof savedLayout> {
  if (!saved) return {};
  let value: unknown;
  try {
    value = JSON.parse(saved);
  } catch (error) {
    if (error instanceof SyntaxError) return {};
    throw error;
  }
  const result = savedLayout.safeParse(value);
  return result.success ? result.data : {};
}

function subscribe(listener: () => void) {
  window.addEventListener('research-layout', listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener('research-layout', listener);
    window.removeEventListener('storage', listener);
  };
}

function savePanels(changes: Partial<Record<Side, Panel>>) {
  const current = parseLayout(localStorage.getItem(key));
  localStorage.setItem(key, JSON.stringify({ ...current, ...changes }));
  window.dispatchEvent(new Event('research-layout'));
}

function save(side: Side, panel: Panel) {
  savePanels({ [side]: panel });
}

function columns(materials: number, conversation: number) {
  return { main: { gridTemplateColumns: `${materials}px 0 minmax(0, 1fr) 0 ${conversation}px` } };
}

export function useDesktopPanels(ref: RefObject<HTMLElement | null>, width: number | null) {
  const enabled = width !== null;
  const available = width ?? 0;
  const t = useTranslations();
  const saved = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
    () => null,
  );
  const fitsPreferred = available >= preferred.materials + minimum.reader + preferred.conversation;
  const [lastSide, setLastSide] = useState<Side>('conversation');
  const [zen, setZen] = useState(false);
  const beforeZen = useRef<Record<Side, boolean> | null>(null);
  const singleSide = available < minimum.materials + minimum.conversation + minimum.reader;
  const normalPanels = useMemo(() => {
    const preferences = parseLayout(saved);
    const materials = preferences.materials ?? { open: fitsPreferred, width: preferred.materials };
    const conversation = preferences.conversation ?? { open: true, width: preferred.conversation };
    if (!singleSide || !materials.open || !conversation.open) return { materials, conversation };
    return lastSide === 'materials'
      ? { materials, conversation: { ...conversation, open: false } }
      : { materials: { ...materials, open: false }, conversation };
  }, [saved, fitsPreferred, singleSide, lastSide]);
  const panels = enabled && zen ? {
    materials: { ...normalPanels.materials, open: false },
    conversation: { ...normalPanels.conversation, open: false },
  } : normalPanels;
  const toggleZen = () => {
    if (!enabled) return;
    const prior = beforeZen.current;
    if (prior) {
      beforeZen.current = null;
      setZen(false);
      savePanels({
        materials: { ...normalPanels.materials, open: prior.materials },
        conversation: { ...normalPanels.conversation, open: prior.conversation },
      });
    } else if (panels.materials.open || panels.conversation.open) {
      beforeZen.current = { materials: panels.materials.open, conversation: panels.conversation.open };
      setZen(true);
    }
  };
  const [dragging, setDragging] = useState(false);
  const [closing, setClosing] = useState<Side | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const frame = useRef(0);
  const lastFrame = useRef(0);
  const frozenReader = useRef<HTMLElement | null>(null);
  const resetAnimation = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    if (!enabled) return;
    const shell = ref.current!.parentElement!;
    return () => {
      cancelAnimationFrame(frame.current);
      resetAnimation.current?.cancel();
      frame.current = 0;
      dragRef.current = null;
      frozenReader.current?.style.removeProperty('width');
      frozenReader.current = null;
      delete shell.dataset.layoutMoving;
      setDragging(false);
      setClosing(null);
    };
  }, [enabled, ref]);

  const widths = {
    materials: Math.max(
      minimum.materials,
      Math.min(320, panels.materials.width, available - minimum.reader - (panels.conversation.open ? minimum.conversation : 0)),
    ),
    conversation: panels.conversation.width,
  };
  widths.conversation = Math.max(
    minimum.conversation,
    Math.min(
      widths.conversation,
      available * 0.6,
      available - (panels.materials.open ? widths.materials : 0) - minimum.reader,
    ),
  );

  const beginLayoutChange = useCallback(() => {
    const element = ref.current!;
    const reader = element.querySelector<HTMLElement>('.reader-panel')!;
    if (reader.dataset.resizeMode === 'deferred') {
      const scale = element.getBoundingClientRect().width / element.offsetWidth;
      const width = reader.getBoundingClientRect().width / scale;
      frozenReader.current = reader.firstElementChild as HTMLElement;
      frozenReader.current.style.width = `${width}px`;
    }
    element.parentElement!.dataset.layoutMoving = 'true';
  }, [ref]);
  const finishLayoutChange = useCallback(() => {
    frozenReader.current?.style.removeProperty('width');
    frozenReader.current = null;
    delete ref.current!.parentElement!.dataset.layoutMoving;
  }, [ref]);
  function moveDivider(side: Side, width: number) {
    const element = ref.current!;
    element.style.gridTemplateColumns = columns(side === 'materials' ? width : panels.materials.open ? widths.materials : 0,
      side === 'conversation' ? width : panels.conversation.open ? widths.conversation : 0).main.gridTemplateColumns;
  }
  function updateDrag(time: number) {
    const current = dragRef.current!;
    if (time - lastFrame.current < 16) {
      frame.current = requestAnimationFrame(updateDrag);
      return;
    }
    lastFrame.current = time;
    frame.current = 0;
    moveDivider(current.side, current.width);
  }
  function maximum(side: Side) {
    const other = side === 'materials' ? 'conversation' : 'materials';
    const room = available - (panels[other].open ? widths[other] : 0) - minimum.reader;
    return Math.max(
      minimum[side],
      Math.min(side === 'materials' ? 320 : available * 0.6, room),
    );
  }
  const setOpen = useCallback((side: Side, open: boolean) => {
    if (zen && open) {
      beforeZen.current = null;
      setZen(false);
    } else if (normalPanels[side].open === open) return;
    if (open) setLastSide(side);
    save(side, { ...normalPanels[side], open });
  }, [normalPanels, zen]);
  function finish(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const current = dragRef.current;
    if (current?.pointerId !== event.pointerId) return;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    ref.current!.style.gridTemplateColumns = layoutColumns.main.gridTemplateColumns;
    if (!cancelled)
      save(current.side, {
        open: !current.closing,
        width: current.closing ? panels[current.side].width : current.width,
      });
    dragRef.current = null;
    setDragging(false);
    setClosing(null);
    finishLayoutChange();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function separator(side: Side) {
    const visible = panels[side].open;
    return {
      role: 'separator' as const,
      'aria-label': side === 'materials' ? t('workspaces.resizeMaterials') : t('workspaces.resizeConversation'),
      'aria-orientation': 'vertical' as const,
      'aria-controls': `${side}-panel`,
      'aria-valuemin': minimum[side],
      'aria-valuemax': Math.round(maximum(side)),
      'aria-valuenow': Math.round(widths[side]),
      tabIndex: visible ? 0 : -1,
      hidden: !visible,
      onPointerDown(event: PointerEvent<HTMLDivElement>) {
        if (event.button !== 0 || dragRef.current) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        const element = ref.current!;
        resetAnimation.current?.cancel();
        const rect = element.getBoundingClientRect();
        beginLayoutChange();
        const next = { side, pointerId: event.pointerId, width: widths[side], closing: false, left: rect.left, right: rect.right,
          scale: rect.width / element.offsetWidth, maximum: maximum(side) };
        dragRef.current = next;
        lastFrame.current = 0;
        setDragging(true);
      },
      onPointerMove(event: PointerEvent<HTMLDivElement>) {
        const current = dragRef.current;
        if (current?.side !== side || current.pointerId !== event.pointerId) return;
        const requested =
          side === 'materials'
            ? (event.clientX - current.left) / current.scale
            : (current.right - event.clientX) / current.scale;
        current.width = Math.max(minimum[side], Math.min(current.maximum, requested));
        const willClose = requested <= 48;
        if (current.closing !== willClose) setClosing(willClose ? side : null);
        current.closing = willClose;
        if (!frame.current) frame.current = requestAnimationFrame(updateDrag);
      },
      onPointerUp: finish,
      onPointerCancel: (event: PointerEvent<HTMLDivElement>) => finish(event, true),
      onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => finish(event, true),
      onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (event.key === 'Enter') {
          event.preventDefault();
          setOpen(side, false);
          return;
        }
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
          return;
        event.preventDefault();
        const delta =
          (event.key === 'ArrowRight' ? 16 : -16) *
          (side === 'materials' ? 1 : -1);
        const next =
          event.key === 'Home'
            ? minimum[side]
            : event.key === 'End'
              ? maximum(side)
              : widths[side] + delta;
        save(side, {
          open: true,
          width: Math.max(minimum[side], Math.min(maximum(side), next)),
        });
      },
      onDoubleClick() {
        if (!visible || dragRef.current) return;
        const element = ref.current!;
        resetAnimation.current?.cancel();
        // Use the layout's actual clamped destination rather than animating past the available room.
        const from = element.style.gridTemplateColumns;
        save(side, { ...panels[side], width: preferred[side] });
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          resetAnimation.current = element.animate([{ gridTemplateColumns: from }, {}], { duration: 150, easing: 'ease-out' });
        }
      },
    };
  }
  const { materials, conversation } = widths;
  const materialsOpen = panels.materials.open;
  const conversationOpen = panels.conversation.open;
  const layoutColumns = useMemo(() => columns(materialsOpen ? materials : 0, conversationOpen ? conversation : 0),
    [materialsOpen, conversationOpen, materials, conversation]);
  const style = useMemo(() => ({
    '--materials-content-width': `${materials}px`,
    '--conversation-content-width': `${conversation}px`,
  }) as CSSProperties, [materials, conversation]);
  return { panels, setOpen, separator, closing, dragging, columns: layoutColumns, style, zen, toggleZen };
}
