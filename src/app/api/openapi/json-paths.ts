import 'server-only';

import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

import { modelConnectionIdSchema } from '@/app/models/schema';
import { apiErrorSchema } from '@/shared/http/api-error';
import { idSchema } from '@/shared/schema';

type JsonPath = {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  response: z.ZodType;
  body?: z.ZodType;
  query?: z.ZodObject;
  status?: number;
};

export function registerJsonPaths(registry: OpenAPIRegistry, routes: JsonPath[]) {
  for (const route of routes) {
    const params = Object.fromEntries(
      Array.from(route.path.matchAll(/\{(\w+)\}/g), (match) => [
        match[1],
        match[1] === 'providerId' || route.path.startsWith('/api/model-providers/connections/') ? modelConnectionIdSchema : idSchema,
      ]),
    );
    registry.registerPath({
      method: route.method,
      path: route.path,
      request: {
        params: z.object(params),
        ...(route.query ? { query: route.query } : {}),
        ...(route.body
          ? {
              body: { content: { 'application/json': { schema: route.body } } },
            }
          : {}),
      },
      responses: {
        [route.status ?? 200]: {
          description: 'Success',
          content: { 'application/json': { schema: route.response } },
        },
        default: {
          description: 'Error',
          content: { 'application/json': { schema: apiErrorSchema } },
        },
      },
    });
  }
}
