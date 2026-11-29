import './ComposerQueue.css';

import { X } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { QueuedMessage } from '../../schema';
import { requestJson } from '@/shared/http/request-json';

export function ComposerQueue({ url, queue, running, disabled, runAction }: {
  url: string;
  queue: QueuedMessage[];
  running: boolean;
  disabled: boolean;
  runAction: (action: () => Promise<unknown>) => Promise<void>;
}) {
  const t = useTranslations();
  if (!queue.length) return null;

  return <section className="composer-queue" aria-label={t('conversations.queuedMessages')}>
    <div className="composer-queue-heading">
      <span role="status">{t(running ? 'conversations.queuedMessages' : 'conversations.queuePaused')} · {queue.length}</span>
      {!running && <button className="text-action" type="button" disabled={disabled}
        onClick={() => void runAction(() => requestJson(`${url}/queue`, { method: 'POST' }))}>
        {t('conversations.resumeQueue')}
      </button>}
    </div>
    <ol>
      {queue.map((item, index) => <li key={item.id}>
        <span title={item.text}>{item.text}</span>
        <button className="icon-button" type="button" disabled={disabled}
          aria-label={t('conversations.removeQueued', { value0: index + 1 })}
          onClick={() => void runAction(() => requestJson(`${url}/queue?id=${item.id}`, { method: 'DELETE' }))}>
          <X size={16} aria-hidden="true" />
        </button>
      </li>)}
    </ol>
  </section>;
}
