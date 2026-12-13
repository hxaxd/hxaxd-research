import { ArrowLeft, FolderOpen } from 'lucide-react';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { TaskStatusDot } from '@/app/conversations/components/TaskStatusDot';
import type { TaskStatus } from '@/app/conversations/task-status';
import { SettingsButton } from '@/app/settings/components/SettingsDialog';
import type { Pane } from '../../workbench-location';
import './mobile.css';

export function MobileHeader({ pane, navigate, tasksOpen, onCloseTasks, workspace, reader, conversation, status, count }: {
  pane: Pane;
  navigate: (pane: Pane) => void;
  tasksOpen: boolean;
  onCloseTasks: () => void;
  workspace: ReactNode;
  reader: ReactNode;
  conversation: ReactNode;
  status: TaskStatus;
  count: number;
}) {
  const t = useTranslations();
  const back = useRef<HTMLButtonElement>(null);
  const previous = useRef({ pane, tasksOpen });
  useLayoutEffect(() => {
    if (previous.current.pane === pane && previous.current.tasksOpen === tasksOpen) return;
    previous.current = { pane, tasksOpen };
    if (!document.activeElement?.closest('[role="dialog"]')) back.current?.focus({ preventScroll: true });
  }, [pane, tasksOpen]);

  const inChat = pane === 'conversation';
  const inTasks = inChat && tasksOpen;
  const target = inChat ? 'materials' : 'conversation';
  const action = t(inTasks ? 'conversations.closeTaskList' : inChat ? 'files.materials' : 'workspaces.backToChat');
  return (
    <header className="mobile-header">
      <button type="button" ref={back} className="icon-button task-status-anchor" aria-label={action} title={action}
        aria-controls={inTasks ? 'task-list-view' : target + '-panel'}
        onClick={() => inTasks ? onCloseTasks() : navigate(target)}>
        {inChat && !inTasks ? <FolderOpen size={21} aria-hidden="true" /> : <ArrowLeft size={21} aria-hidden="true" />}
        {!inChat && status !== 'idle' && <TaskStatusDot status={status} count={count} corner />}
      </button>
      <div className="mobile-heading">{inChat ? conversation : pane === 'reader' ? reader : workspace}</div>
      {pane !== 'reader' && <SettingsButton />}
    </header>
  );
}
