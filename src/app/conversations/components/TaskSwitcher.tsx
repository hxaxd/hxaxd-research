import { ArrowLeft, ListTodo, Plus } from 'lucide-react';
import { useFormatter, useTranslations } from 'use-intl';

import { EntitySwitcher } from '@/shared/ui/EntitySwitcher';
import { summarizeTasks, taskStatus } from '../task-status';
import type { WorkspaceConversations } from '../use-workspace-conversations';
import { TaskStatusDot } from './TaskStatusDot';

export function TaskSwitcher({ chat, compact = false }: { chat: WorkspaceConversations; compact?: boolean }) {
  const t = useTranslations('conversations');
  const format = useFormatter();
  const { tasksOpen, setTasksOpen, createConversation, openTask, renameConversation, deleteConversation,
    conversations, conversationId, otherTasks, unreadIds } = chat;
  const { status, count } = summarizeTasks(otherTasks, unreadIds);
  const toggleLabel = t(tasksOpen ? 'closeTaskList' : 'taskList');
  return <>
    {(!compact || !tasksOpen) && <button type="button" className="icon-button task-list-toggle task-status-anchor"
      aria-label={toggleLabel} title={toggleLabel}
      aria-expanded={tasksOpen} aria-controls={tasksOpen ? 'task-list-view' : undefined}
      onClick={() => setTasksOpen(!tasksOpen)}>
      {tasksOpen ? <ArrowLeft size={17} aria-hidden="true" /> : <ListTodo size={17} aria-hidden="true" />}
      {!tasksOpen && status !== 'idle' && <TaskStatusDot status={status} count={count} corner />}
    </button>}
    {tasksOpen
      ? <h2 className="task-list-title">{t('taskList')} <span>{format.number(conversations.length)}</span></h2>
      : <EntitySwitcher key={conversationId} className="conversation-name" value={conversationId ?? ''}
        label={t('switch')} nameLabel={t('name')} items={conversations} onSelect={openTask}
        itemStatus={task => {
          const state = taskStatus(task, unreadIds);
          return state !== 'idle' && <TaskStatusDot status={state} />;
        }}
        createLabel={t('create')} onCreate={createConversation} onSave={name => renameConversation(conversationId!, name)}
        onDelete={deleteConversation} deleteActionLabel={t('delete')} deleteLabel={name => t('deleteNamed', { name })} />}
    <button type="button" className="icon-button quick-create-task" aria-label={t('create')} title={t('create')} onClick={createConversation}>
      <Plus size={17} aria-hidden="true" />
    </button>
  </>;
}
