import 'server-only';

import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

import {
  fileEntrySchema,
  fileListQuerySchema,
  createMaterialSchema,
  createMaterialResultSchema,
  directoryResultSchema,
  materialPathSchema,
  moveMaterialSchema,
  savedTextSchema,
  saveTextSchema,
  folderMarkerRequestSchema,
  folderMarkerSchema,
  importResultSchema,
  textFileSchema,
} from '@/app/files/schema';
import {
  createWorkspaceSchema,
  workspaceSchema,
} from '@/app/workspaces/schema';
import {
  idSchema,
  renameSchema,
} from '@/shared/schema';
import { workspaceMemorySchema } from '@/app/workspaces/memory';
import { registerJsonPaths } from './json-paths';

const prefix = '/api/workspaces/{workspaceId}';

export function registerWorkspaceJsonPaths(registry: OpenAPIRegistry) {
  registerJsonPaths(registry, [
    {
      method: 'get',
      path: '/api/workspaces',
      response: z.array(workspaceSchema),
    },
    {
      method: 'post',
      path: '/api/workspaces',
      response: workspaceSchema,
      body: createWorkspaceSchema,
      status: 201,
    },
    {
      method: 'patch',
      path: prefix,
      response: workspaceSchema,
      body: renameSchema,
    },
    { method: 'get', path: prefix, response: workspaceSchema },
    { method: 'get', path: `${prefix}/memory`, response: workspaceMemorySchema },
    { method: 'delete', path: `${prefix}/memory`, response: workspaceMemorySchema },
    { method: 'post', path: `${prefix}/files`, body: createMaterialSchema, response: createMaterialResultSchema, status: 201 },
    { method: 'put', path: `${prefix}/file`, body: saveTextSchema, response: savedTextSchema },
    { method: 'patch', path: `${prefix}/file`, body: moveMaterialSchema, response: moveMaterialSchema },
    { method: 'delete', path: `${prefix}/file`, query: materialPathSchema, response: directoryResultSchema },
    {
      method: 'patch',
      path: `${prefix}/files`,
      body: folderMarkerRequestSchema,
      response: directoryResultSchema.extend({ marker: folderMarkerSchema.optional() }),
    },
    {
      method: 'get',
      path: `${prefix}/files`,
      response: z.array(fileEntrySchema),
      query: fileListQuerySchema,
    },
  ]);
}

export function registerWorkspaceAssetPaths(registry: OpenAPIRegistry) {
  const params = z.object({ workspaceId: idSchema });
  registry.registerPath({
    method: 'get',
    path: `${prefix}/preview/{path}`,
    request: { params: params.extend({ path: z.string().describe('Workspace relative file path; may contain slashes') }) },
    responses: {
      200: { description: 'Document or relative preview asset', content: { 'application/octet-stream': { schema: z.string() } } },
      206: { description: 'Byte range' },
      416: { description: 'Invalid byte range' },
    },
  });
  registry.registerPath({
    method: 'get',
    path: `${prefix}/file`,
    request: {
      params,
      query: z.object({
        path: z.string(),
        format: z.literal('text').optional(),
        download: z.string().optional(),
      }),
    },
    responses: {
      200: {
        description: 'File or text preview',
        content: {
          'application/octet-stream': { schema: z.string() },
          'application/json': { schema: textFileSchema },
        },
      },
      206: { description: 'Byte range' },
      416: { description: 'Invalid byte range' },
    },
  });
  registry.registerPath({
    method: 'post',
    path: `${prefix}/imports`,
    request: {
      params,
      body: {
        content: {
          'multipart/form-data': {
            schema: z.object({
              metadata: z
                .string()
                .describe('JSON: target, optional folderName, optional paper (writes research.json); precedes files'),
              files: z.array(z.string().openapi({ format: 'binary' })),
            }),
          },
        },
      },
    },
    responses: {
      201: {
        description: 'Import result',
        content: { 'application/json': { schema: importResultSchema } },
      },
    },
  });
}

export function registerWorkspaceEventsPath(registry: OpenAPIRegistry) {
  const params = z.object({ workspaceId: idSchema });
  registry.registerPath({
    method: 'get',
    path: `${prefix}/files/events`,
    request: { params },
    responses: {
      200: {
        description: 'SSE data: changed relative paths; named reader events contain ReaderRequest; named conversation events contain the initial activity list, activity transitions, or removals',
        content: { 'text/event-stream': { schema: z.string() } },
      },
    },
  });
}
