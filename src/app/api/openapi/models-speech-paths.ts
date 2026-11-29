import 'server-only';

import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

import {
  authorizationCallbackSchema,
  authorizationRequestSchema,
  authorizationSchema,
  deepseekKeySchema,
  modelCatalogSchema,
  providerSettingsSchema,
  modelConnectionInputSchema,
  modelDiscoverySchema,
  modelDiscoveryResultSchema,
  speechChatgptSchema,
  speechConnectionInputSchema,
  speechSelectionSchema,
  speechSettingsSchema,
  speechConnectionRefSchema,
} from '@/app/models/schema';
import {
  speechRealtimeResultSchema,
  speechRealtimeSchema,
  speechTestResultSchema,
  speechTranscriptSchema,
  speechSynthesisSchema,
} from '@/app/speech/schema';
import { synthesisSelectionSchema } from '@/app/speech/providers';
import { apiErrorSchema } from '@/shared/http/api-error';
import { assistantPromptSchema } from '@/app/settings/assistant-prompt';
import {
  deleteSkillSchema,
  skillsQuerySchema,
  skillsSchema,
  toggleSkillSchema,
} from '@/app/settings/skills';
import { registerJsonPaths } from './json-paths';

export function registerConnectionJsonPaths(registry: OpenAPIRegistry) {
  registerJsonPaths(registry, [
    { method: 'put', path: '/api/model-providers/deepseek/key', body: deepseekKeySchema, response: providerSettingsSchema },
    { method: 'patch', path: '/api/speech/synthesis', body: synthesisSelectionSchema, response: speechSettingsSchema },
    { method: 'post', path: '/api/model-providers/connections', body: modelConnectionInputSchema, response: providerSettingsSchema },
    { method: 'patch', path: '/api/model-providers/connections/{id}', body: modelConnectionInputSchema, response: providerSettingsSchema },
    { method: 'delete', path: '/api/model-providers/connections/{id}', response: providerSettingsSchema },
    { method: 'post', path: '/api/model-providers/discover', body: modelDiscoverySchema, response: modelDiscoveryResultSchema },
  ]);
}

export function registerModelSpeechJsonPaths(registry: OpenAPIRegistry) {
  registerJsonPaths(registry, [
    { method: 'get', path: '/api/models', response: modelCatalogSchema },
    { method: 'get', path: '/api/settings/assistant-prompt', response: assistantPromptSchema },
    { method: 'put', path: '/api/settings/assistant-prompt', body: assistantPromptSchema, response: assistantPromptSchema },
    { method: 'get', path: '/api/settings/skills', query: skillsQuerySchema, response: skillsSchema },
    { method: 'patch', path: '/api/settings/skills', body: toggleSkillSchema, response: skillsSchema },
    { method: 'delete', path: '/api/settings/skills', query: deleteSkillSchema, response: skillsSchema },
    {
      method: 'get',
      path: '/api/model-providers',
      response: providerSettingsSchema,
    },
    {
      method: 'delete',
      path: '/api/model-providers/{providerId}',
      response: providerSettingsSchema,
    },
    {
      method: 'post',
      path: '/api/model-providers/{providerId}/authorization',
      body: authorizationRequestSchema,
      response: authorizationSchema,
    },
    {
      method: 'delete',
      path: '/api/model-providers/{providerId}/authorization',
      body: authorizationRequestSchema,
      response: authorizationSchema,
    },
    {
      method: 'post',
      path: '/api/model-providers/{providerId}/authorization/callback',
      body: authorizationCallbackSchema,
      response: authorizationSchema,
    },
    {
      method: 'get',
      path: '/api/speech',
      response: speechSettingsSchema,
    },
    {
      method: 'patch',
      path: '/api/speech',
      body: speechSelectionSchema,
      response: speechSettingsSchema,
    },
    {
      method: 'post',
      path: '/api/speech/connections',
      body: speechConnectionInputSchema,
      response: speechSettingsSchema,
    },
    {
      method: 'patch',
      path: '/api/speech/connections/{id}',
      body: speechConnectionInputSchema,
      response: speechSettingsSchema,
    },
    {
      method: 'delete',
      path: '/api/speech/connections/{id}',
      response: speechSettingsSchema,
    },
    {
      method: 'patch',
      path: '/api/speech/chatgpt',
      body: speechChatgptSchema,
      response: speechSettingsSchema,
    },
    {
      method: 'post',
      path: '/api/speech/test',
      body: speechConnectionRefSchema,
      response: speechTestResultSchema,
    },
    {
      method: 'post',
      path: '/api/speech/realtime',
      body: speechRealtimeSchema,
      response: speechRealtimeResultSchema,
    },
  ]);
}

export function registerAudioPaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: 'post', path: '/api/speech/synthesis',
    request: { body: { content: { 'application/json': { schema: speechSynthesisSchema } } } },
    responses: {
      200: { description: 'Synthesized speech', content: { 'audio/wav': { schema: z.string().openapi({ format: 'binary' }) } } },
      default: { description: 'Error', content: { 'application/json': { schema: apiErrorSchema } } },
    },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/speech/transcriptions',
    request: {
      body: {
        content: {
          'multipart/form-data': {
            schema: z.object({
              connectionId: z.string(),
              audio: z.string().openapi({ format: 'binary' }),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Transcribed text',
        content: { 'application/json': { schema: speechTranscriptSchema } },
      },
      default: {
        description: 'Error',
        content: { 'application/json': { schema: apiErrorSchema } },
      },
    },
  });
}
