import './TaskListView.css';

import { ArrowLeft, Check, FolderOpen, Pencil, Plus, Square, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useFormatter, useTranslations } from 'use-intl';

import { ContextMenu, ContextMenuItem, ContextMenuSeparator } from '@/shared/ui/ContextMenu';
import { CreateEntityDialog } from '@/shared/ui/CreateEntityDialog';
import { DeleteEntityDialog } from '@/shared/ui/DeleteEntityDialog';

import type { Conversation } from '../schema';
import { TaskStatusDot } from './TaskStatusDot';
import { isActiveTask, taskStatus, taskStatusKeys } from '@/app/conversations/task-status';
import { taskElapsed, useTaskClock } from './use-task-clock';

export function TaskListView({ tasks, activeId, unread, onOpen, onCreate, onClose, onRename, onStop, onDelete }: {
  tasks: Conversation[];
  activeId: string | null;
  unread: ReadonlySet<string>;
  onOpen: (id: string) => void;
  onCreate: () => void;
  onClose: () => void;
  onRename: (id: string, name: string) => Promise<void>;
  onStop: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const [renaming, setRenaming] = useState<Conversation | null>(null);
  const [removing, setRemoving] = useState<Conversation | null>(null);
  const [stopId, setStopId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [stopError, setStopError] = useState('');
  const sorted = [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const attention: Conversation[] = [];
  const rest: Conversation[] = [];
  for (const task of sorted) {
    const status = taskStatus(task, unread);
    if (isActiveTask(status) || status === 'failed' || status === 'unread') attention.push(task);
    else rest.push(task);
  }
  const now = useTaskClock(tasks.some(task => isActiveTask(task.activity?.state)));

  async function stop(id: string) {
    setStopId(id);
    setStopError('');
    try { await onStop(id); }
    catch (error) { setStopError((error as Error).message); }
    finally { setStopId(null); }
  }
  async function remove(task: Conversation) {
    setDeleting(true);
    setDeleteError('');
    try { await onDelete(task.id); setRemoving(null); }
    catch (error) { setDeleteError((error as Error).message); }
    finally { setDeleting(false); }
  }

  function row(task: Conversation, highlighted: boolean) {
    const activity = task.activity;
    const status = taskStatus(task, unread);
    const canStop = activity?.state === 'running' || activity?.state === 'waiting';
    const relative = isActiveTask(activity?.state) && activity?.startedAt ? taskElapsed(activity.startedAt, now)
      : format.relativeTime(new Date(activity?.finishedAt ?? task.updatedAt), { now });
    const detail = activity?.detail;
    const statusLabel = t(`conversations.${taskStatusKeys[activity?.state ?? 'idle']}`);
    const rename = () => setRenaming(task);
    const confirm = () => { setDeleteError(''); setRemoving(task); };
    return <ContextMenu key={task.id} trigger={<div className="task-list-row" data-highlighted={highlighted}>
      <button type="button" className="task-row-open" onClick={() => onOpen(task.id)} aria-current={activeId === task.id ? 'true' : undefined}>
        <TaskStatusDot status={status} />
        <span className="task-row-text">
          <span className="task-row-name" title={task.name}>{task.name}</span>
          {highlighted && <span className="task-row-detail" title={detail}>{statusLabel}{detail && ` · ${detail}`}</span>}
        </span>
        <time dateTime={activity?.finishedAt ?? activity?.startedAt ?? task.updatedAt}>{relative}</time>
        {activeId === task.id && <Check size={14} className="task-row-current" aria-hidden="true" />}
      </button>
      <div className="task-row-actions">
        {canStop && <button type="button" className="icon-button task-row-stop" disabled={stopId !== null}
          aria-label={t('common.stop')} title={t('common.stop')} onClick={() => void stop(task.id)}><Square size={14} aria-hidden="true" /></button>}
        <button type="button" className="icon-button task-row-quick" aria-label={t('common.renameItem', { value0: task.name })}
          title={t('common.rename')} onClick={rename}><Pencil size={14} aria-hidden="true" /></button>
        <button type="button" className="icon-button task-row-quick" aria-label={t('conversations.deleteNamed', { name: task.name })}
          title={t('conversations.delete')} onClick={confirm}><Trash2 size={14} aria-hidden="true" /></button>
      </div>
    </div>}>
      <ContextMenuItem onSelect={() => onOpen(task.id)}><FolderOpen size={15} aria-hidden="true" />{t('files.open')}</ContextMenuItem>
      <ContextMenuItem onSelect={rename}><Pencil size={15} aria-hidden="true" />{t('common.rename')}</ContextMenuItem>
      {canStop && <ContextMenuItem disabled={stopId !== null} onSelect={() => void stop(task.id)}><Square size={15} aria-hidden="true" />{t('common.stop')}</ContextMenuItem>}
      <ContextMenuSeparator />
      <ContextMenuItem danger onSelect={confirm}><Trash2 size={15} aria-hidden="true" />{t('conversations.delete')}</ContextMenuItem>
    </ContextMenu>;
  }

  return <section id="task-list-view" className="task-list-view" aria-label={t('conversations.taskList')}>
    <header className="task-list-heading">
      <button type="button" className="icon-button" onClick={onClose} aria-label={t('conversations.closeTaskList')} title={t('conversations.closeTaskList')}>
        <ArrowLeft size={16} aria-hidden="true" />
      </button>
      <h2>{t('conversations.taskList')} <span>{format.number(tasks.length)}</span></h2>
      <button type="button" className="button secondary" onClick={onCreate}><Plus size={15} aria-hidden="true" />{t('conversations.createTask')}</button>
    </header>
    {stopError && <p className="error-message" role="alert">{stopError}</p>}
    <div className="task-list-scroll">
      {!!attention.length && <section aria-labelledby="task-attention-heading">
        <h3 id="task-attention-heading">{t('conversations.taskAttention')}</h3>{attention.map(task => row(task, true))}
      </section>}
      <section aria-labelledby="task-all-heading">
        <h3 id="task-all-heading">{t('conversations.allTasks')}</h3>{rest.map(task => row(task, false))}
        {!tasks.length && <p className="task-list-empty">{t('conversations.none')}</p>}
      </section>
    </div>
    {renaming && <CreateEntityDialog open onOpenChange={next => { if (!next) setRenaming(null); }} title={t('common.rename')}
      initialName={renaming.name} onSubmit={name => onRename(renaming.id, name)} />}
    <DeleteEntityDialog open={!!removing} onOpenChange={next => { if (!next) setRemoving(null); }}
      title={t('conversations.delete')} name={removing?.name ?? ''} pending={deleting} error={deleteError}
      onConfirm={() => { if (removing) void remove(removing); }} />
  </section>;
}
