import { z } from 'zod';

import { fileAttachmentsSchema, maxImageClips, imageClipSchema, readingContextSchema, quoteTextSchema, textQuoteSchema, type ImageClip } from '@/app/files/schema';
import { thinkingLevelSchema } from '@/app/models/schema';
import { createNamedSchema, idSchema } from '@/shared/schema';

export const createConversationSchema = createNamedSchema;
const conversationActivityStateSchema = z.enum(['idle', 'running', 'waiting', 'compacting', 'completed', 'failed']);
const conversationActivitySchema = z.object({
  state: conversationActivityStateSchema,
  detail: z.string().optional(),
  startedAt: z.string().nullable().optional(),
  finishedAt: z.string().nullable().optional(),
  queueCount: z.number().int().nonnegative().optional(),
});
export type ConversationActivity = z.infer<typeof conversationActivitySchema>;
export const conversationSchema = createConversationSchema.extend({
  activity: conversationActivitySchema.optional(),
  workspaceId: idSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});
const activityUpdateSchema = z.object({ conversationId: idSchema, activity: conversationActivitySchema });
export const workspaceConversationEventSchema = z.union([
  z.object({ conversations: z.array(conversationSchema) }),
  z.object({ conversation: conversationSchema }),
  activityUpdateSchema,
  z.object({ conversationId: idSchema, removed: z.literal(true) }),
]);
export type WorkspaceConversationEvent = z.infer<typeof workspaceConversationEventSchema>;

const assistantQuoteSchema = z.object({ messageId: z.string().min(1).max(128), text: quoteTextSchema });
export const maxTextQuotes = 12;
export const textQuotesSchema = z.array(z.union([assistantQuoteSchema, textQuoteSchema])).max(maxTextQuotes);
export type AssistantQuote = z.infer<typeof assistantQuoteSchema>;
export type ConversationQuote = z.infer<typeof textQuotesSchema>[number];
export const sendMessageSchema = z.object({
  id: idSchema,
  text: z.string().trim().min(1).max(100000),
  model: z.string().min(1),
  thinkingLevel: thinkingLevelSchema.optional(),
  reading: readingContextSchema.nullable().default(null),
  secondaryReading: readingContextSchema.nullable().optional(),
  clips: z.array(imageClipSchema).max(maxImageClips).optional(),
  attachments: fileAttachmentsSchema.optional(),
  quotes: textQuotesSchema.optional(),
  queueIfBusy: z.boolean().optional(),
});
export const compactConversationSchema = z.object({
  model: z.string().min(1),
  instructions: z.string().trim().max(4000).optional(),
});
export const compactConversationResultSchema = z.object({
  summary: z.string(),
  tokensBefore: z.number().int().nonnegative(),
  firstKeptEntryId: z.string().min(1),
});
export const deleteConversationResultSchema = z.object({ id: idSchema });
export const stopRunSchema = z.object({ id: idSchema, pending: z.boolean().optional() });
export const answerQuestionSchema = z.object({
  id: z.string().min(1),
  answer: z.string().trim().min(1).max(10000).nullable(),
});
export const questionSchema = z.object({
  id: z.string(),
  prompt: z.string(),
  options: z.array(z.string()),
  answer: z.string().nullable().optional(),
});
export type UserQuestion = z.infer<typeof questionSchema>;
export const conversationImageQuerySchema = z.object({
  message: z.coerce.number().int().positive(),
  index: z.coerce.number().int().nonnegative(),
});
const runStatusSchema = z.enum(['accepted', 'running', 'completed', 'cancelled', 'failed']);
export const runSchema = z.object({
  id: idSchema,
  conversationId: idSchema,
  status: runStatusSchema,
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  errorCode: z.string().nullable(),
  retrying: z.boolean(),
});
const queuedMessageSchema = z.object({ id: idSchema, text: z.string(), status: z.literal('queued') });
export const messageSubmissionSchema = z.union([
  runSchema, queuedMessageSchema, z.object({ id: idSchema, status: z.literal('received') }),
]);
const contextUsageSchema = z.object({
  tokens: z.number().int().nonnegative().nullable(),
  contextWindow: z.number().int().positive(),
  percent: z.number().min(0).max(100).nullable(),
});
const chatMessageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant', 'tool', 'compaction']),
  tokensBefore: z.number().int().nonnegative().optional(),
  attachments: fileAttachmentsSchema.optional(),
  text: z.string(),
  images: z.array(z.object({ url: z.string() })).optional(),
  quotes: textQuotesSchema.optional(),
  toolName: z.string().optional(),
  args: z.record(z.string(), z.unknown()).optional(),
  pending: z.boolean().optional(),
  isError: z.boolean().optional(),
  question: questionSchema.optional(),
  branches: z.array(z.object({ label: z.string(), status: z.enum(['queued', 'running', 'done', 'error']) })).optional(),
});
export const conversationSnapshotSchema = z.object({
  revision: z.number(),
  messages: z.array(chatMessageSchema),
  contextUsage: contextUsageSchema.nullable().optional(),
  compacting: z.boolean().optional(),
  run: runSchema.nullable(),
  queue: z.array(queuedMessageSchema),
  error: z.string().nullable(),
});
export const conversationEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('snapshot'), snapshot: conversationSnapshotSchema }),
  z.object({
    type: z.literal('update'), from: z.number(), keep: z.number().int().nonnegative(),
    snapshot: conversationSnapshotSchema,
  }),
]);
export type Conversation = z.infer<typeof conversationSchema>;
export type ConversationRun = z.infer<typeof runSchema>;
export type QueuedMessage = z.infer<typeof queuedMessageSchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ConversationSnapshot = z.infer<typeof conversationSnapshotSchema>;
export type ConversationEvent = z.infer<typeof conversationEventSchema>;
export type ContextUsage = z.infer<typeof contextUsageSchema>;
export type CompactConversation = z.infer<typeof compactConversationSchema>;
export type SendMessage = Omit<z.infer<typeof sendMessageSchema>, 'clips'> & { clips?: ImageClip[] };
