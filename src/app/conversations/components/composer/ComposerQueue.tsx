import './ComposerQueue.css';

import { Pencil, X } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { QueuedMessage } from '../../schema';
import { requestJson } from '@/shared/http/request-json';

export function ComposerQueue({ url, queue, running, disabled, runAction, onEdit }: {
  url: string;
  queue: QueuedMessage[];
  running: boolean;
  disabled: boolean;
  runAction: (action: () => Promise<unknown>) => Promise<void>;
  onEdit: (text: string) => void;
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
      {queue.map((item, index) => {
        const edit = t('conversations.editQueued', { value0: index + 1 });
        const remove = t('conversations.removeQueued', { value0: index + 1 });
        const removeItem = () => requestJson(`${url}/queue?id=${item.id}`, { method: 'DELETE' });
        return <li key={item.id}>
          <span title={item.text}>{item.text}</span>
          <button className="icon-button" type="button" disabled={disabled} aria-label={edit} title={edit}
            onClick={() => void runAction(async () => { await removeItem(); onEdit(item.text); })}>
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button className="icon-button" type="button" disabled={disabled} aria-label={remove} title={remove}
            onClick={() => void runAction(removeItem)}>
            <X size={16} aria-hidden="true" />
          </button>
        </li>;
      })}
    </ol>
  </section>;
}
