import { useEffect, useLayoutEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { useTranslations } from 'use-intl';

import type { FileEntry } from '../../schema';
import { parentDirectory, startWorkspaceDrag } from '../../workspace-drag';
import type { FileAction } from './FileActionDialogs';
import type { MoveMaterial } from './use-tree-drop';

export type RevealRequest = { path: string; id: number };
export type TreeRowActions = {
  move: MoveMaterial;
  onAction: (action: FileAction) => void;
  onAttach: (path: string) => void;
  revealRequest: RevealRequest | null;
  claimReveal: (id: number) => boolean;
};

export function useTreeRow(file: FileEntry, { move, onAction, revealRequest, claimReveal }: TreeRowActions, main?: string) {
  const t = useTranslations('files');
  const row = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const inProgress = useRef(false);
  const renameAfterMenu = useRef(false);
  const [renaming, setRenaming] = useState(false);
  const [value, setValue] = useState(file.name);
  const [revealed, setRevealed] = useState(false);
  const revealId = revealRequest?.path === file.path ? revealRequest.id : undefined;
  const pulse = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (pulse.current !== null) clearTimeout(pulse.current); }, []);
  useEffect(() => {
    if (revealId === undefined) return;
    const frame = requestAnimationFrame(() => {
      const button = row.current?.querySelector<HTMLButtonElement>('.file-open');
      if (!button || !claimReveal(revealId)) return;
      button.focus({ preventScroll: true });
      row.current?.scrollIntoView({ block: 'nearest', behavior: document.documentElement.hasAttribute('data-reduce-motion') ? 'instant' : 'smooth' });
      setRevealed(true);
      if (pulse.current !== null) clearTimeout(pulse.current);
      pulse.current = setTimeout(() => setRevealed(false), 1200);
    });
    return () => cancelAnimationFrame(frame);
  }, [revealId, claimReveal]);
  useLayoutEffect(() => {
    if (!renaming) return;
    const dot = file.kind === 'file' ? file.name.lastIndexOf('.') : -1;
    input.current?.focus();
    input.current?.setSelectionRange(0, dot > 0 ? dot : file.name.length);
  }, [renaming, file.kind, file.name]);

  function rename() {
    inProgress.current = true;
    setValue(file.name);
    setRenaming(true);
  }
  function finish(commit: boolean, restoreFocus: boolean) {
    if (!inProgress.current) return;
    inProgress.current = false;
    const name = value.trim();
    setRenaming(false);
    if (restoreFocus) requestAnimationFrame(() => row.current?.querySelector<HTMLButtonElement>('.file-open')?.focus({ preventScroll: true }));
    if (!commit || !name || name === file.name || /[/\\]|^\.{1,2}$/.test(name)) return;
    void move(file.path, [parentDirectory(file.path), name].filter(Boolean).join('/'), 'rename');
  }
  return {
    renaming,
    requestRename: () => { renameAfterMenu.current = true; },
    onMenuClose: (event: Event) => {
      if (!renameAfterMenu.current) return;
      renameAfterMenu.current = false;
      event.preventDefault();
      rename();
    },
    input: <input className="file-inline-rename" aria-label={t('rename')} ref={input} value={value} maxLength={255}
      onChange={event => setValue(event.target.value)} onBlur={() => finish(true, false)}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        if (event.key === 'Enter' || event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          if (event.key === 'Enter' && /[/\\]|^\.{1,2}$/.test(value.trim())) {
            event.currentTarget.setCustomValidity(t('invalidName'));
            event.currentTarget.reportValidity();
            event.currentTarget.setCustomValidity('');
          } else finish(event.key === 'Enter', true);
        }
      }} />,
    rowProps: {
      ref: row, 'data-path': file.path, 'data-revealed': revealed || undefined, draggable: !renaming,
      onDragStart(event: DragEvent<HTMLDivElement>) {
        if (renaming || (event.target as Element).closest('.icon-button, .folder-toggle, input')) { event.preventDefault(); return; }
        startWorkspaceDrag(event.dataTransfer, { type: 'material', item: { path: file.path, kind: file.kind, main } });
      },
      onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (!(event.target instanceof HTMLElement) || !event.target.matches('button.file-open') || event.nativeEvent.isComposing) return;
        if (event.key === 'F2') rename();
        else if (event.key === 'Delete') onAction({ kind: 'delete', path: file.path });
        else return;
        event.preventDefault();
        event.stopPropagation();
      },
    },
  };
}

export function navigateTree(event: KeyboardEvent<HTMLDivElement>) {
  const button = event.target;
  const tree = event.currentTarget;
  if (!(button instanceof HTMLButtonElement) || !button.matches('.file-open') || !tree.contains(button)) return;
  const row = button.closest('.file-tree-row');
  const folder = row?.parentElement?.closest('.file-tree-folder');
  const toggle = row?.querySelector<HTMLButtonElement>('.folder-toggle');
  const open = toggle?.getAttribute('aria-expanded') === 'true';
  let next: HTMLButtonElement | null | undefined;
  switch (event.key) {
    case 'ArrowDown': case 'ArrowUp': {
      const buttons = Array.from(tree.querySelectorAll<HTMLButtonElement>('button.file-open'));
      next = buttons[buttons.indexOf(button) + (event.key === 'ArrowDown' ? 1 : -1)];
      break;
    }
    case 'ArrowRight':
      if (toggle && !open) toggle.click();
      else if (toggle) next = folder?.querySelector<HTMLButtonElement>(':scope > .file-tree button.file-open');
      break;
    case 'ArrowLeft':
      if (toggle && open) toggle.click();
      else next = (toggle ? folder?.parentElement?.closest('.file-tree-folder') : folder)
        ?.querySelector<HTMLButtonElement>(':scope > .file-tree-row > button.file-open');
      break;
    default: return;
  }
  event.preventDefault();
  next?.focus();
}
