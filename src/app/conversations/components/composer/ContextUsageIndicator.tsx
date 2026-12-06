import './ContextUsageIndicator.css';

import * as Popover from '@radix-ui/react-popover';
import { Minimize2 } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useFormatter, useTranslations } from 'use-intl';

import type { ContextUsage } from '../../schema';

type UsageProps = { usage?: ContextUsage | null; compacting: boolean; disabled: boolean; onCompact: () => void };

function usageFill(usage: UsageProps['usage']) {
  return Math.max(0, Math.min(100, usage?.percent ?? 0));
}

function ContextGauge({ usage }: Pick<UsageProps, 'usage'>) {
  const format = useFormatter();
  const fill = usageFill(usage);
  const percent = usage?.percent == null ? '—' : format.number(usage.percent / 100, { style: 'percent', maximumFractionDigits: 0 });
  return <>
    <svg className="context-ring" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle className="context-ring-track" cx="7" cy="7" r="5.5" />
      <circle className="context-ring-fill" cx="7" cy="7" r="5.5" pathLength="100" transform="rotate(-90 7 7)"
        strokeDasharray={`${fill} ${100 - fill}`} />
    </svg>
    <span className="context-percent">{percent}</span>
  </>;
}

function usageLevel(percent: number) {
  return percent >= 90 ? 'danger' : percent >= 75 ? 'waiting' : 'normal';
}

export function ContextUsageDetails({ usage, compacting, disabled, onCompact }: UsageProps) {
  const t = useTranslations('conversations');
  const format = useFormatter();
  return <div className="context-usage-details" data-level={usageLevel(usage?.percent ?? 0)} role="group" aria-label={t('contextUsage')}>
    <div className="context-usage-summary">
      <ContextGauge usage={usage} />
      {usage && <span className="context-tokens">{t('contextTokens', { tokens: usage.tokens === null ? '—' : format.number(usage.tokens), window: format.number(usage.contextWindow) })}</span>}
    </div>
    <div className="context-progress" aria-hidden="true">
      <div className="context-progress-fill" style={{ '--context-fill': usageFill(usage) / 100 } as CSSProperties} />
    </div>
    <Popover.Close asChild><button type="button" className="context-compact-action" disabled={disabled || compacting} onClick={onCompact}>
      <Minimize2 size={14} aria-hidden="true" />{t('compactContext')}
    </button></Popover.Close>
  </div>;
}

export function ContextUsageIndicator(props: UsageProps) {
  const t = useTranslations('conversations');
  const label = t('contextUsage');
  return <Popover.Root>
    <Popover.Trigger type="button" className="context-usage" data-level={usageLevel(props.usage?.percent ?? 0)}
      data-compacting={props.compacting} aria-label={label} title={label}>
      <ContextGauge usage={props.usage} />
      {props.compacting && <span role="status">{t('compacting')}</span>}
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content className="context-usage-popover menu-surface" aria-label={label} align="end" side="top" sideOffset={6}>
        <ContextUsageDetails {...props} />
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}
