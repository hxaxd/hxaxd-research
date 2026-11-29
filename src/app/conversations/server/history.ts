import 'server-only';
import { text as t } from '@/app/i18n/server.mjs';

import { z } from 'zod';
import { calculateContextTokens, type SessionManager } from '@earendil-works/pi-coding-agent';

import { fileAttachmentsSchema } from '@/app/files/schema';

import { ApiError } from '@/shared/http/api-error';
import { idSchema } from '@/shared/schema';

import { openConversation } from './conversations';
import { mapPiMessage, toolCallArgs } from './pi-events';
import { textQuotesSchema, type ChatMessage, type ContextUsage, type ConversationQuote } from '../schema';

export const submissionEntryType = 'workbench-submission';
const submissionEntrySchema = z.object({ id: idSchema, digest: z.string() });

export function savedSubmissionDigest(manager: SessionManager, id: string) {
  let digest: string | undefined;
  for (const entry of manager.getBranch()) {
    if (entry.type === 'custom' && entry.customType === submissionEntryType) {
      const submission = submissionEntrySchema.parse(entry.data);
      digest = submission.id === id ? submission.digest : undefined;
    } else if (entry.type === 'message' && entry.message.role === 'user' && digest) {
      return digest;
    }
  }
}

export function readConversationHistory(manager: SessionManager, workspaceId: string, id: string) {
  let quotes: ConversationQuote[] = [];
  let attachments: string[] = [];
  let submissionId: string | undefined;
  const args = new Map<string, Record<string, unknown>>();
  return manager.getBranch().flatMap((entry): ChatMessage[] => {
    if (entry.type === 'custom' && entry.customType === submissionEntryType) {
      submissionId = submissionEntrySchema.parse(entry.data).id;
      quotes = [];
      attachments = [];
    }
    if (entry.type === 'custom_message' && entry.customType === 'reading-context') {
      const details = entry.details as { quotes?: unknown; attachments?: unknown } | undefined;
      quotes = textQuotesSchema.parse(details?.quotes ?? []);
      attachments = fileAttachmentsSchema.parse(details?.attachments ?? []);
    }
    if (entry.type === 'compaction') return [{
      id: entry.id, role: 'compaction', text: entry.summary,
      ...(typeof entry.tokensBefore === 'number' ? { tokensBefore: entry.tokensBefore } : {}),
    }];
    if (entry.type !== 'message') return [];
    for (const [callId, value] of toolCallArgs(entry.message)) args.set(callId, value);
    const message = mapPiMessage(
      entry.message.role === 'user' ? submissionId ?? entry.id : entry.id,
      entry.message, `/api/workspaces/${workspaceId}/conversations/${id}/images`, args,
    );
    if (message?.role === 'user') {
      if (quotes.length) message.quotes = quotes;
      if (attachments.length) message.attachments = attachments;
      quotes = [];
      attachments = [];
      submissionId = undefined;
    }
    return message ? [message] : [];
  });
}

export function readHistoryContextUsage(manager: SessionManager, contextWindow?: number): ContextUsage | null {
  if (!contextWindow || contextWindow <= 0) return null;
  let tokens: number | null = null;
  for (const entry of manager.getBranch().reverse()) {
    if (entry.type === 'compaction') break;
    if (entry.type !== 'message') continue;
    const { message } = entry;
    if (message.role !== 'assistant' || message.stopReason === 'aborted' || message.stopReason === 'error' || !message.usage) continue;
    const count = calculateContextTokens(message.usage);
    if (count > 0) { tokens = count; break; }
  }
  return { tokens, contextWindow, percent: tokens === null ? null : Math.min(100, tokens / contextWindow * 100) };
}

export function readConversationImage(root: string, workspaceId: string, id: string, timestamp: number, index: number) {
  for (const entry of openConversation(root, workspaceId, id).getBranch()) {
    if (entry.type !== 'message') continue;
    const message = entry.message;
    if (message.role !== 'user' || message.timestamp !== timestamp) continue;
    const { content } = message;
    const image = Array.isArray(content) ? content.filter(item => item.type === 'image')[index] : undefined;
    if (!image) break;
    return new Response(Buffer.from(image.data, 'base64'), { headers: {
      'Content-Type': image.mimeType,
      'Cache-Control': 'private, max-age=31536000, immutable',
    } });
  }
  throw new ApiError(404, 'image_not_found', t('errors.imageMissing'));
}
