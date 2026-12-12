import './TaskStatusDot.css';

import { useTranslations } from 'use-intl';

import { taskStatusKeys, type TaskStatus } from '../task-status';

export function TaskStatusDot({ status, corner = false, count }: { status: TaskStatus; corner?: boolean; count?: number }) {
  const t = useTranslations('conversations');
  const label = t(taskStatusKeys[status]);
  const title = count ? `${label} · ${t('activeTasksCount', { count })}` : label;
  return <span className={corner ? 'task-status-dot task-status-corner' : 'task-status-dot'} data-status={status}
    role="img" aria-label={title} title={title} />;
}
