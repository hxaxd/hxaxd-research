'use client';

import './EntitySwitcher.css';

import * as Dialog from '@radix-ui/react-dialog';
import * as Popover from '@radix-ui/react-popover';
import { clsx } from 'clsx';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { ContextMenu, ContextMenuItem, ContextMenuSeparator } from './ContextMenu';

export function EntitySwitcher({
  value,
  label,
  nameLabel,
  items,
  onSelect,
  onCreate,
  createLabel,
  onSave,
  onDelete,
  deleteLabel,
  deleteActionLabel,
  leading,
  className = '',
}: {
  value: string;
  label: string;
  nameLabel: string;
  items: { id: string; name: string }[];
  onSelect: (id: string) => void;
  onCreate: () => void;
  createLabel: string;
  onSave: (value: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  deleteLabel?: (name: string) => string;
  deleteActionLabel?: string;
  leading?: ReactNode;
  className?: string;
}) {
  const t = useTranslations();
  const selected = items.find(item => item.id === value);
  const name = selected?.name ?? label;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cancelled = useRef(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const contextHandoff = useRef(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function remove(id: string) {
    setDeleting(true);
    setDeleteError('');
    try {
      await onDelete?.(id);
      setDeleteId(null);
      setConfirmDelete(null);
    } catch (error) {
      setDeleteError((error as Error).message);
    } finally {
      setDeleting(false);
    }
  }

  function changeOpen(next: boolean) {
    if (deleting) return;
    if (!next) { setDeleteId(null); setDeleteError(''); }
    setOpen(next);
  }

  function rename() {
    changeOpen(false);
    setDraft(name);
    setError('');
    setEditing(true);
  }

  async function save() {
    if (cancelled.current) {
      cancelled.current = false;
      setEditing(false);
      return;
    }
    const next = draft.trim();
    if (!next) {
      setError(t('errors.nameRequired'));
      return;
    }
    if (next === name) {
      setEditing(false);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSave(next);
      setEditing(false);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <Popover.Anchor asChild>
      <span ref={anchor} className={clsx('entity-switcher', className)} data-open={open}>
        {editing ? (
          <span className="entity-switcher-editing">
          {leading}
          <input
            className="entity-switcher-input"
            aria-label={nameLabel}
            value={draft}
            maxLength={160}
            disabled={busy}
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => void save()}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === 'Escape' || event.key === 'Enter') {
                event.preventDefault();
                cancelled.current = event.key === 'Escape';
                event.currentTarget.blur();
              }
            }}
          />
          </span>
        ) : (
          <ContextMenu trigger={
            <Popover.Trigger asChild>
              <button type="button" className="entity-switcher-name" aria-label={label} title={name}>
                {leading}<span>{name}</span>
              </button>
            </Popover.Trigger>
          } onCloseAutoFocus={event => {
            if (contextHandoff.current) event.preventDefault();
            contextHandoff.current = false;
          }}>
            <ContextMenuItem disabled={!selected || deleting} onSelect={() => { contextHandoff.current = true; rename(); }}>
              <Pencil size={15} aria-hidden="true" />{t('common.rename')}
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => { contextHandoff.current = true; changeOpen(false); onCreate(); }}>
              <Plus size={15} aria-hidden="true" />{createLabel}
            </ContextMenuItem>
            {onDelete && deleteLabel && selected && <>
              <ContextMenuSeparator />
              <ContextMenuItem danger onSelect={() => {
                contextHandoff.current = true;
                changeOpen(false);
                setConfirmDelete(selected.id);
              }}><Trash2 size={15} aria-hidden="true" />{deleteActionLabel ?? deleteLabel(name)}</ContextMenuItem>
            </>}
          </ContextMenu>
        )}
        {error && (
          <span className="inline-name-error" role="alert">
            {error}
          </span>
        )}
      </span>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content className="entity-switcher-menu menu-surface" aria-label={label} align="start" sideOffset={8} collisionPadding={12}
          onInteractOutside={event => { if (anchor.current?.contains(event.target as Node)) event.preventDefault(); }}
          onCloseAutoFocus={event => { if (editing || confirmDelete) event.preventDefault(); }}>
          <div className="entity-switcher-list" role="group" aria-label={label}>
            {items.map(item => {
              const select = <button className="menu-item" key={item.id} aria-pressed={item.id === value} disabled={deleting}
                title={item.name} onClick={() => { onSelect(item.id); changeOpen(false); }}>
                <span>{item.name}</span>{item.id === value && <Check size={15} aria-hidden="true" />}
              </button>;
              const label = onDelete && deleteLabel?.(item.name);
              if (!label && item.id !== value) return select;
              return <div className="entity-switcher-row" key={item.id}>
                {select}
                {item.id === value && <button type="button" className="icon-button" disabled={deleting}
                  aria-label={t('common.renameItem', { value0: item.name })} title={t('common.rename')} onClick={rename}>
                  <Pencil size={15} aria-hidden="true" />
                </button>}
                {label && <button type="button" className="icon-button entity-delete" aria-label={label} title={label} disabled={deleting}
                  aria-expanded={deleteId === item.id} onClick={() => {
                    setDeleteId(deleteId === item.id ? null : item.id);
                    setDeleteError('');
                  }}><Trash2 size={15} aria-hidden="true" /></button>}
                {deleteId === item.id && <div className="entity-delete-confirm" role="group" aria-label={label}>
                  <button type="button" className="menu-item" disabled={deleting} onClick={() => { setDeleteId(null); setDeleteError(''); }}>{t('common.cancel')}</button>
                  <button type="button" className="menu-item entity-delete" disabled={deleting} onClick={() => void remove(item.id)}>{t('common.deleteConfirm')}</button>
                  {deleteError && <p role="alert" className="error-message">{deleteError}</p>}
                </div>}
              </div>;
            })}
          </div>
          <button className="menu-item entity-switcher-create" disabled={deleting} onClick={() => { changeOpen(false); onCreate(); }}>
            <Plus size={16} aria-hidden="true" />{createLabel}
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
    <Dialog.Root open={!!confirmDelete} onOpenChange={next => { if (!next && !deleting) setConfirmDelete(null); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <div className="dialog-heading"><Dialog.Title>{deleteActionLabel ?? deleteLabel?.(name)}</Dialog.Title></div>
          <Dialog.Description>{name}</Dialog.Description>
          {deleteError && <p className="error-message" role="alert">{deleteError}</p>}
          <div className="dialog-actions">
            <Dialog.Close className="button secondary" disabled={deleting}>{t('common.cancel')}</Dialog.Close>
            <button type="button" className="button secondary entity-delete" disabled={deleting}
              onClick={() => { if (confirmDelete) void remove(confirmDelete); }}>{t('common.deleteConfirm')}</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    </>
  );
}
