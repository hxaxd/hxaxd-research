import { BookOpen, Check, Circle, FilePenLine, FileText, FolderOpen, HelpCircle, Layers, LoaderCircle, PanelTop, Search, Terminal, TriangleAlert, Wrench } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { ChatMessage } from '../schema';
import { toolArgumentSummary } from '../tool-summary';

const tools = {
  ask_user: [HelpCircle, 'askUser'], web_search: [Search, 'webSearch'], subagent: [Layers, 'subagent'],
  get_workspace_context: [FolderOpen, 'workspace'], read: [FileText, 'read'], write: [FilePenLine, 'write'], edit: [FilePenLine, 'edit'],
  bash: [Terminal, 'command'], powershell: [Terminal, 'command'], read_pdf_pages: [BookOpen, 'pdf'], open_document: [PanelTop, 'openDocument'],
} as const;

type StepState = NonNullable<ChatMessage['branches']>[number]['status'];

export function useToolPresentation(message?: ChatMessage) {
  const t = useTranslations('tools');
  const name = message?.toolName;
  const tool = name && tools[name as keyof typeof tools];
  const { startPage, endPage, page } = message?.args ?? {};
  const pages = name === 'read_pdf_pages' && typeof startPage === 'number'
    ? typeof endPage === 'number' && endPage !== startPage ? t('pages', { start: startPage, end: endPage }) : t('page', { value0: startPage })
    : name === 'open_document' && typeof page === 'number' ? t('page', { value0: page }) : '';
  return { Icon: tool ? tool[0] : Wrench, label: tool ? t(tool[1]) : name, summary: message ? [toolArgumentSummary(message), pages].filter(Boolean).join(' · ') : '' };
}

export const toolStepStatus = (message: ChatMessage): StepState => message.isError ? 'error' : message.pending ? 'running' : 'done';

export function ToolStepStatus({ status }: { status: StepState }) {
  const t = useTranslations();
  const [Icon, label] = ({
    done: [Check, t('conversations.taskCompleted')], error: [TriangleAlert, t('common.failed')],
    running: [LoaderCircle, t('tools.pending')], queued: [Circle, t('tools.subagentQueued')],
  } as const)[status];
  return <Icon className={`tool-step-status${status === 'running' ? ' tool-spinner' : ''}`} size={14} data-tool-status={status} role="img" aria-label={label} />;
}

export function ToolBranches({ message }: { message: ChatMessage }) {
  const t = useTranslations('tools');
  const tasks = message.args?.tasks;
  const branches = message.branches ?? (message.pending && Array.isArray(tasks) ? tasks.map((task, index) => ({
    label: typeof task?.label === 'string' && task.label.trim() ? task.label : t('subagentTask', { index: index + 1 }),
    status: 'queued' as const,
  })) : []);
  return branches.length > 0 && <ul className="tool-branches">
    {branches.map(({ label, status }, index) => <li key={index}><span title={label}>{label}</span><ToolStepStatus status={status} /></li>)}
  </ul>;
}
