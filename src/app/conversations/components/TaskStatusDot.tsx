import './TaskStatusDot.css';

import { useTranslations } from 'use-intl';

import type { Conversation, ConversationActivity } from '../schema';

export type TaskStatus = ConversationActivity['state'] | 'unread';
export const taskStatusKeys = {
  waiting: 'waitingAnswer', running: 'taskRunning', compacting: 'compacting', completed: 'taskCompleted',
  failed: 'failed', unread: 'taskUnread', idle: 'taskIdle',
} as const;
export const isActiveTask = (state?: TaskStatus) => state === 'waiting' || state === 'running' || state === 'compacting';

export function taskStatus(task: Conversation, unread: ReadonlySet<string>): TaskStatus {
  const state = task.activity?.state ?? 'idle';
  return unread.has(task.id) && (state === 'idle' || state === 'completed') ? 'unread' : state;
}

export function summarizeTasks(tasks: Conversation[], unread: ReadonlySet<string>) {
  const states = tasks.map(task => taskStatus(task, unread));
  const priority = ['waiting', 'running', 'compacting', 'failed', 'unread'] as const;
  return { status: priority.find(state => states.includes(state)) ?? 'idle', count: states.filter(isActiveTask).length } as const;
}

export function TaskStatusDot({ status, corner = false, count }: { status: TaskStatus; corner?: boolean; count?: number }) {
  const t = useTranslations('conversations');
  const label = t(taskStatusKeys[status]);
  const title = count ? `${label} · ${t('activeTasksCount', { count })}` : label;
  return <span className={corner ? 'task-status-dot task-status-corner' : 'task-status-dot'} data-status={status}
    role="img" aria-label={title} title={title} />;
}
