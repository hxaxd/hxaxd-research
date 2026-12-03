import 'server-only';

import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

import {
  compactConversationResultSchema,
  compactConversationSchema,
  deleteConversationResultSchema,
  conversationImageQuerySchema,
  conversationSchema,
  conversationSnapshotSchema,
  createConversationSchema,
  runSchema,
  messageSubmissionSchema,
  sendMessageSchema,
  stopRunSchema,
  answerQuestionSchema,
} from '@/app/conversations/schema';
import { imageClipMimeTypeSchema } from '@/app/files/schema';
import { apiErrorSchema } from '@/shared/http/api-error';
import {
  idSchema,
  renameSchema,
} from '@/shared/schema';
import { registerJsonPaths } from './json-paths';

const prefix = '/api/workspaces/{workspaceId}';

export function registerConversationJsonPaths(registry: OpenAPIRegistry) {
  const conversation = `${prefix}/conversations/{conversationId}`;
  registerJsonPaths(registry, [
    {
      method: 'get',
      path: `${prefix}/conversations`,
      response: z.array(conversationSchema.required({ activity: true })),
    },
    {
      method: 'post',
      path: `${prefix}/conversations`,
      response: conversationSchema,
      body: createConversationSchema,
      status: 201,
    },
    { method: 'get', path: conversation, response: conversationSnapshotSchema },
    { method: 'delete', path: conversation, response: deleteConversationResultSchema },
    { method: 'post', path: `${conversation}/compact`, body: compactConversationSchema, response: compactConversationResultSchema },
    { method: 'post', path: `${conversation}/answers`, body: answerQuestionSchema, response: z.object({ accepted: z.boolean() }) },
    {
      method: 'patch',
      path: conversation,
      response: conversationSchema,
      body: renameSchema,
    },
    {
      method: 'post',
      path: `${conversation}/messages`,
      response: messageSubmissionSchema,
      body: sendMessageSchema,
      status: 202,
    },
    { method: 'post', path: `${conversation}/queue`, response: runSchema.nullable() },
    { method: 'delete', path: `${conversation}/queue`, query: z.object({ id: idSchema }), response: z.object({ removed: z.boolean() }) },
    {
      method: 'post',
      path: `${conversation}/stop`,
      response: runSchema.nullable(),
      body: stopRunSchema,
    },
  ]);
}

export function registerConversationImagesPath(registry: OpenAPIRegistry) {
  const conversation = `${prefix}/conversations/{conversationId}`;
  const params = z.object({ workspaceId: idSchema, conversationId: idSchema });
  registry.registerPath({
    method: 'get',
    path: `${conversation}/images`,
    request: { params, query: conversationImageQuerySchema },
    responses: {
      200: {
        description: 'Image from the Pi conversation history',
        content: Object.fromEntries(imageClipMimeTypeSchema.options.map(mime => [mime, { schema: z.string().openapi({ format: 'binary' }) }])),
      },
      404: { description: 'Image not found', content: { 'application/json': { schema: apiErrorSchema } } },
    },
  });
}

export function registerConversationEventsPath(registry: OpenAPIRegistry) {
  const conversation = `${prefix}/conversations/{conversationId}`;
  registry.registerPath({
    method: 'get',
    path: `${conversation}/events`,
    request: {
      params: z.object({ workspaceId: idSchema, conversationId: idSchema }),
    },
    responses: {
      200: {
        description: 'On connection, SSE sends a full snapshot. Each update replaces the messages after the first keep entries of revision from and supplies the current metadata.',
        content: { 'text/event-stream': { schema: z.string() } },
      },
    },
  });
}
