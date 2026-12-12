import './TaskStatusBar.css';
import './ToolExecutionGroup.css';

import { ChevronDown, CircleAlert, LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import type { ChatMessage, Conversation, ConversationSnapshot } from '../schema';
import { TaskStatusDot } from './TaskStatusDot';
import { isRunning, isActiveTask, taskStatus, taskStatusKeys } from '@/app/conversations/task-status';
import { ToolBranches, ToolStepStatus, toolStepStatus, useToolPresentation } from './tool-presentation';
import { taskElapsed, useTaskClock } from './use-task-clock';

export function TaskActiveStrip({ tasks, unread, onOpen }: { tasks: Conversation[]; unread: ReadonlySet<string>; onOpen: (id: string) => void }) {
  const t = useTranslations('conversations');
  const active = tasks.filter(task => isActiveTask(task.activity?.state) || unread.has(task.id));
  const now = useTaskClock(active.some(task => task.activity?.state === 'running'));
  if (!active.length) return null;
  return <div className="task-active-strip" role="group" aria-label={t('backgroundTasks')}>
    {active.map(task => {
      const status = taskStatus(task, unread);
      const startedAt = task.activity?.startedAt;
      const label = status === 'running' && startedAt ? taskElapsed(startedAt, now)
        : t(status === 'waiting' ? 'taskWaitingShort' : status === 'unread' ? 'taskCompleted' : taskStatusKeys[status]);
      return <button key={task.id} type="button" className="task-active-pill" title={task.name} onClick={() => onOpen(task.id)}>
        <TaskStatusDot status={status} /><span className="task-pill-name">{task.name}</span><span className="task-meta">{label}</span>
      </button>;
    })}
  </div>;
}

export function TaskProgressBar({ snapshot, activity, compacting }: {
  snapshot: ConversationSnapshot | null; activity: Conversation['activity']; compacting: boolean;
}) {
  const run = snapshot?.run;
  const running = isRunning(run);
  const waiting = activity?.state === 'waiting';
  const compact = compacting || activity?.state === 'compacting';
  if (!running && !isActiveTask(activity?.state) && !compact) return null;
  const messages = snapshot?.messages ?? [];
  const turn = running ? messages.findIndex(message => message.role === 'user' && message.id === run.id) : -1;
  const steps = turn < 0 ? [] : messages.slice(turn + 1).filter(message => message.role === 'tool');
  const pending = steps.findLast(step => step.pending);
  const startedAt = compact ? activity?.startedAt ?? (running ? run.startedAt : undefined) : activity?.startedAt ?? run?.startedAt;
  return <Progress key={run?.id ?? startedAt} {...{ steps, pending, startedAt, waiting, compact }} retrying={running && run.retrying} />;
}

function Progress({ steps, pending, startedAt, waiting, compact, retrying }: {
  steps: ChatMessage[]; pending?: ChatMessage; startedAt?: string | null; waiting: boolean; compact: boolean; retrying: boolean;
}) {
  const t = useTranslations('conversations');
  const [expanded, setExpanded] = useState(false);
  const now = useTaskClock(true, startedAt);
  const { label, summary } = useToolPresentation(pending);
  const stage = waiting ? t('waitingChoice') : compact ? t('compacting') : retrying ? t('modelConnectionRetry')
    : label ? [label, summary].filter(Boolean).join(' · ') : t('taskRunning');
  const Icon = waiting ? CircleAlert : LoaderCircle;
  const content = <>
    <Icon size={14} className={waiting ? 'task-progress-waiting' : 'task-progress-running tool-spinner'} aria-hidden="true" />
    <span className="task-progress-stage" title={stage}>{stage}</span>
    {!!steps.length && <span className="task-meta">{t('taskSteps', { count: steps.length })}</span>}
    {startedAt && <time className="task-meta" dateTime={startedAt}>{taskElapsed(startedAt, now)}</time>}
  </>;
  return <div className="task-progress">
    {steps.length ? <button type="button" className="task-progress-bar" aria-expanded={expanded} aria-controls="task-progress-steps" onClick={() => setExpanded(!expanded)}>
      {content}<ChevronDown className="task-progress-chevron" size={14} aria-hidden="true" />
    </button> : <div className="task-progress-bar" role="status">{content}</div>}
    {!!steps.length && <ol hidden={!expanded} id="task-progress-steps" className="task-progress-steps">
      {steps.map(step => <ProgressStep key={step.id} step={step} />)}
    </ol>}
  </div>;
}

function ProgressStep({ step }: { step: ChatMessage }) {
  const { label, summary, Icon } = useToolPresentation(step);
  const name = [label, summary].filter(Boolean).join(' · ');
  return <li>
    <div className="task-progress-step"><Icon size={14} aria-hidden="true" /><span title={name}>{name}</span><ToolStepStatus status={toolStepStatus(step)} /></div>
    <ToolBranches message={step} />
  </li>;
}
