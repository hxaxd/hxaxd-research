import { ListTodo, Plus } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { EntitySwitcher } from '@/shared/ui/EntitySwitcher';
import { summarizeTasks, taskStatus } from '../task-status';
import type { WorkspaceConversations } from '../use-workspace-conversations';
import { TaskStatusDot } from './TaskStatusDot';

export function TaskSwitcher({ chat }: { chat: WorkspaceConversations }) {
  const t = useTranslations('conversations');
  const { tasksOpen, setTasksOpen, createConversation, openTask, renameConversation, deleteConversation,
    conversations, conversationId, otherTasks, unreadIds } = chat;
  const { status, count } = summarizeTasks(otherTasks, unreadIds);
  return <>
    <button type="button" className="icon-button task-list-toggle task-status-anchor" aria-label={t('taskList')} title={t('taskList')}
      aria-pressed={tasksOpen} aria-controls={tasksOpen ? 'task-list-view' : undefined} onClick={() => setTasksOpen(!tasksOpen)}>
      <ListTodo size={17} aria-hidden="true" />
      {status !== 'idle' && <TaskStatusDot status={status} count={count} corner />}
    </button>
    <EntitySwitcher key={conversationId} className="conversation-name" value={conversationId ?? ''}
      label={t('switch')} nameLabel={t('name')} items={conversations} onSelect={openTask}
      itemStatus={task => {
        const state = taskStatus(task, unreadIds);
        return state !== 'idle' && <TaskStatusDot status={state} />;
      }}
      createLabel={t('create')} onCreate={createConversation} onSave={name => renameConversation(conversationId!, name)}
      onDelete={deleteConversation} deleteActionLabel={t('delete')} deleteLabel={name => t('deleteNamed', { name })} />
    <button type="button" className="icon-button quick-create-task" aria-label={t('create')} title={t('create')} onClick={createConversation}>
      <Plus size={17} aria-hidden="true" />
    </button>
  </>;
}
