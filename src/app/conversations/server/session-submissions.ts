import 'server-only';

import type { z } from 'zod';
import { text as t } from '@/app/i18n/server.mjs';
import { ApiError } from '@/shared/http/api-error';

import type { ConversationRun, ConversationSnapshot, QueuedMessage, sendMessageSchema } from '../schema';

export type PendingSubmission = {
  input: z.output<typeof sendMessageSchema>;
  context: string | null;
  requestDigest: string;
};

export function queuedMessage({ input }: PendingSubmission): QueuedMessage {
  return { id: input.id, text: input.text.length > 160 ? `${input.text.slice(0, 160)}…` : input.text, status: 'queued' };
}

type SubmissionState = {
  snapshot: ConversationSnapshot;
  queue: PendingSubmission[];
  execution?: Promise<unknown>;
  requestDigest?: string;
};

type Receipt = { run: ConversationRun; requestDigest: string };
const receiptLimit = 128;

export class SubmissionReceipts {
  private readonly receipts = new Map<string, Receipt | null>();

  existing(key: string, requestId: string, requestDigest: string, active?: SubmissionState) {
    const activeRun = active?.snapshot.run;
    const queued = active?.queue.find(item => item.input.id === requestId);
    const receipt = this.receipts.get(`${key}/${requestId}`);
    if (receipt === null) throw new ApiError(409, 'submission_cancelled', t('conversations.sendStopped'));
    const previous = queued ? { run: queuedMessage(queued), requestDigest: queued.requestDigest }
      : activeRun?.id === requestId && active?.execution
        ? { run: activeRun, requestDigest: active.requestDigest }
        : receipt;
    if (previous) {
      if (previous.requestDigest !== requestDigest)
        throw new ApiError(409, 'conflict', t('errors.requestConflict'));
      return previous.run;
    }
  }

  remember(key: string, receipt: Receipt | null) {
    this.receipts.set(key, receipt);
    if (this.receipts.size > receiptLimit) {
      const oldest = this.receipts.keys().next();
      if (!oldest.done) this.receipts.delete(oldest.value);
    }
  }

  get(key: string) { return this.receipts.get(key); }

  deleteConversation(key: string) {
    for (const receipt of this.receipts.keys()) if (receipt.startsWith(`${key}/`)) this.receipts.delete(receipt);
  }
}
