import 'server-only';
import { text as t, requestLocale, withLocale } from '@/app/i18n/server.mjs';

import { randomUUID } from 'node:crypto';

import type { z } from 'zod';

import { ApiError, isApiError, type ApiErrorResponse } from '@/shared/http/api-error';
import { idSchema } from '@/shared/schema';

export async function handleApiRequest(
  request: Request,
  operation: () => Promise<unknown> | unknown,
): Promise<Response> {
  return withLocale(requestLocale(request), async () => {
    const requestId = randomUUID();
    function errorResponse(status: number, code: string, message: string) {
      const body: ApiErrorResponse = { error: { code, message, requestId } };
      return Response.json(body, { status });
    }

    try {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
        const origin = request.headers.get('origin');
        if (origin !== null) {
          const source = URL.parse(origin);
          const target = new URL(request.url);
          // Next can rewrite the URL hostname. The Host header keeps the requested address.
          const host = request.headers.get('host') ?? target.host;
          if (
            !source || !['127.0.0.1', 'localhost', '[::1]'].includes(source.hostname) ||
            source.protocol !== target.protocol ||
            source.host !== host
          )
            throw new ApiError(
              403,
              'invalid_origin',
              t('errors.origin'),
            );
        }
      }
      const result = await operation();
      const response =
        result instanceof Response ? result : Response.json(result);
      if (!response.headers.has('Cache-Control'))
        response.headers.set('Cache-Control', 'no-store');
      response.headers.set('X-Content-Type-Options', 'nosniff');
      response.headers.set('X-Request-Id', requestId);
      return response;
    } catch (error) {
      if (isApiError(error))
        return errorResponse(error.status, error.code, error.message);
      console.error('Request failed', requestId, error);
      return errorResponse(500, 'internal_error', t('errors.internal', {value0: requestId.slice(0, 8)}));
    }
  });
}

function invalidInput() {
  return new ApiError(400, 'invalid_input', t('errors.input'));
}

export function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw invalidInput();
  return result.data;
}

export function parseJsonInput<T>(schema: z.ZodType<T>, text: string): T {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) throw invalidInput();
    throw error;
  }
  return parseInput(schema, value);
}

export async function validatedIds<P extends Record<string, string>>(context: {
  params: Promise<P>;
}): Promise<P> {
  const params = await context.params;
  for (const value of Object.values(params)) parseInput(idSchema, value);
  return params;
}
