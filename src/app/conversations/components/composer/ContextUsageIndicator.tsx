import './ContextUsageIndicator.css';

import * as Popover from '@radix-ui/react-popover';
import { LoaderCircle } from 'lucide-react';
import { useFormatter, useTranslations } from 'use-intl';

import type { ContextUsage } from '../../schema';

export function ContextUsageIndicator({ usage, compacting, disabled, onCompact }: {
  usage?: ContextUsage | null;
  compacting: boolean;
  disabled: boolean;
  onCompact: () => void;
}) {
  const t = useTranslations('conversations');
  const format = useFormatter();
  if (!usage && !compacting) return null;
  const label = t('contextUsage');
  const percent = usage?.percent == null ? '—' : format.number(usage.percent / 100, { style: 'percent', maximumFractionDigits: 0 });
  const fill = usage?.percent ?? 0;
  return <Popover.Root>
    <Popover.Trigger type="button" className="context-usage" data-level={fill >= 90 ? 'danger' : fill >= 75 ? 'waiting' : 'normal'} aria-label={label} title={label}>
      {compacting ? <><LoaderCircle size={14} className="tool-spinner" aria-hidden="true" /><span role="status">{t('compacting')}</span></> : <>
        <svg className="context-ring" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <circle className="context-ring-track" cx="7" cy="7" r="5.5" />
          <circle className="context-ring-fill" cx="7" cy="7" r="5.5" pathLength="100" transform="rotate(-90 7 7)"
            strokeDasharray={`${fill} ${100 - fill}`} />
        </svg>
        <span>{percent}</span>
      </>}
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content className="context-usage-popover menu-surface" aria-label={label} align="end" side="top" sideOffset={6}>
        {usage && <span>{t('contextTokens', { tokens: usage.tokens === null ? '—' : format.number(usage.tokens), window: format.number(usage.contextWindow) })}</span>}
        <Popover.Close asChild><button type="button" className="menu-item" disabled={disabled || compacting} onClick={onCompact}>
          {t('compactContext')}
        </button></Popover.Close>
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}
