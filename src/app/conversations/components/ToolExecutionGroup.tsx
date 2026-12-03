import './ToolExecutionGroup.css';

import { clsx } from 'clsx';
import { ChevronDown } from 'lucide-react';
import { memo } from 'react';
import { useTranslations } from 'use-intl';

import type { ChatMessage } from '../schema';
import { ToolBranches, ToolStepStatus, toolStepStatus, useToolPresentation } from './tool-presentation';

export const ToolExecutionGroup = memo(function ToolExecutionGroup({ messages }: { messages: ChatMessage[] }) {
  const t = useTranslations('tools');
  return <ol className="tool-timeline" aria-label={t('group', { count: messages.length })}>
    {messages.map(message => <li key={message.id}><ToolExecutionMessage message={message} /></li>)}
  </ol>;
}, (previous, next) => previous.messages.length === next.messages.length &&
  previous.messages.every((message, index) => message === next.messages[index]));

function ToolExecutionMessage({ message }: { message: ChatMessage }) {
  const t = useTranslations('tools');
  const { label, summary, Icon } = useToolPresentation(message);
  const hasArgs = !!message.args && Object.keys(message.args).length > 0;
  return <>
    <details className={clsx('tool-message', message.isError && 'tool-error')} open={message.isError || undefined}>
      <summary className="tool-summary" title={summary || undefined}>
        <Icon className="tool-kind" size={15} aria-hidden="true" />
        <span className="tool-label">{label}</span>
        {summary && <code className="tool-chip">{summary}</code>}
        <ToolStepStatus status={toolStepStatus(message)} />
        <ChevronDown className="tool-chevron" size={13} aria-hidden="true" />
      </summary>
      <div className="tool-detail">
        {hasArgs && <ToolSection label={t('input')}>{JSON.stringify(message.args, null, 2)}</ToolSection>}
        <ToolSection label={t('output')} error={message.isError}>
          {message.text || t(message.pending ? 'pending' : 'noOutput')}
        </ToolSection>
      </div>
    </details>
    <ToolBranches message={message} />
  </>;
}

function ToolSection({ label, error, children }: { label: string; error?: boolean; children: string }) {
  return <section className="tool-section">
    <h4>{label}</h4>
    <pre className={clsx('tool-section-output', error && 'is-error')}>{children}</pre>
  </section>;
}
