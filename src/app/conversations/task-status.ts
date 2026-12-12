import type { Conversation, ConversationActivity, ConversationRun } from './schema';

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

export function isRunning(run?: ConversationRun | null): run is ConversationRun & { status: 'accepted' | 'running' } {
  return run?.status === 'accepted' || run?.status === 'running';
}
