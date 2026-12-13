import 'server-only';

import type { ExtensionFactory } from '@earendil-works/pi-coding-agent';
import { z } from 'zod';

const hostedWebSearchApis = new Set(['openai-responses', 'openai-codex-responses']);

const searchCallItemSchema = z.object({
  id: z.string().min(1),
  type: z.literal('web_search_call'),
  status: z.string().optional(),
  action: z.object({
    query: z.string().optional(),
    queries: z.array(z.string()).optional(),
  }).optional(),
});

const streamEventSchema = z.object({
  type: z.enum(['response.output_item.added', 'response.output_item.done']),
  item: searchCallItemSchema,
});

export type NativeWebSearchEvent = {
  type: 'start' | 'end';
  id: string;
  query?: string;
  queries?: string[];
  failed?: boolean;
};

function supportsNativeWebSearch(api?: string) {
  return Boolean(api && hostedWebSearchApis.has(api));
}

export function nativeWebSearchExtension(onEvent?: (event: NativeWebSearchEvent) => void): ExtensionFactory {
  return pi => {
    pi.on('before_provider_request', (event, ctx) => {
      if (!supportsNativeWebSearch(ctx.model?.api)) return;
      const payload = event.payload;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return;
      const body = payload as Record<string, unknown>;
      const tools = Array.isArray(body.tools) ? body.tools : [];
      if (tools.some(tool => tool && typeof tool === 'object' && (tool as { type?: unknown }).type === 'web_search')) return;
      return { ...body, tools: [...tools, { type: 'web_search' }] };
    });
    pi.on('provider_stream_event', event => {
      if (!onEvent || !supportsNativeWebSearch(event.api)) return;
      const parsed = streamEventSchema.safeParse(event.data);
      if (!parsed.success) return;
      const { type, item } = parsed.data;
      const queries = item.action?.queries?.filter(Boolean);
      const query = item.action?.query?.trim() || queries?.[0];
      onEvent({
        type: type === 'response.output_item.added' ? 'start' : 'end',
        id: item.id,
        query,
        queries,
        failed: item.status === 'failed' || item.status === 'incomplete',
      });
    });
  };
}
