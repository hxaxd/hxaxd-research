import 'server-only';
import { text as t } from '@/app/i18n/server.mjs';

import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import stripJsonComments from 'strip-json-comments';
import type { ModelRuntime } from '@earendil-works/pi-coding-agent';

import type { AppConfig } from '@/app/config.mjs';
import { ApiError } from '@/shared/http/api-error';
import { SpeechConnections } from './speech-connections';
import type { DiscoveredModel, ModelConnectionInput, ModelDiscoveryInput } from '../schema';

const storedModel = z.looseObject({ id: z.string(), contextWindow: z.number().optional(), maxTokens: z.number().optional() });
const storedProvider = z.looseObject({ name: z.string().optional(), baseUrl: z.string().optional(),
  api: z.string().optional(), apiKey: z.string().optional(), models: z.array(storedModel).optional() });
const storedConfiguration = z.looseObject({ providers: z.record(z.string(), storedProvider) });
type CatalogModel = ReturnType<ModelRuntime['getModels']>[number];

function read(config: AppConfig) {
  const file = path.join(config.piDir, 'models.json');
  if (!existsSync(file)) return { providers: {} } as z.infer<typeof storedConfiguration>;
  const text = readFileSync(file, 'utf8');
  let value: unknown;
  try { value = JSON.parse(stripJsonComments(text.replace(/^\uFEFF/, ''))); }
  catch { throw new ApiError(422, 'model_config_invalid', t('errors.modelsParse')); }
  const result = storedConfiguration.safeParse(value);
  if (!result.success) throw new ApiError(422, 'model_config_invalid', t('errors.modelsFormat'));
  return result.data;
}

function knownModel(runtime: ModelRuntime, id: string, api: string, connectionId?: string) {
  const candidates = runtime.getModels().filter(model => model.id === id && model.provider !== connectionId);
  // OpenAI-compatible connections inherit OpenAI's own capabilities before gateway overrides.
  return candidates.find(model => model.api === api && model.provider === 'openai')
    ?? candidates.find(model => model.api === api) ?? candidates[0];
}

function describe(id: string, model?: CatalogModel): DiscoveredModel {
  const automatic = model ? { contextWindow: model.contextWindow, maxTokens: model.maxTokens, vision: model.input.includes('image'), reasoning: model.reasoning } : {};
  return { id, name: model?.name ?? id, recognized: Boolean(model), automatic, ...automatic };
}

export function listModelConnections(config: AppConfig, runtime: ModelRuntime) {
  return Object.entries(read(config).providers).map(([id, provider]) => ({
    id, name: provider.name ?? runtime.getProvider(id)?.name ?? id,
    baseUrl: provider.baseUrl ?? runtime.getModels(id)[0]?.baseUrl ?? '',
    api: provider.api ?? runtime.getModels(id)[0]?.api ?? 'openai-completions',
    models: (provider.models ?? runtime.getModels(id)).map(model => {
      const automatic = describe(model.id, knownModel(runtime, model.id, provider.api ?? '', id));
      const current = {
        ...(model.contextWindow === undefined ? {} : { contextWindow: model.contextWindow }),
        ...(model.maxTokens === undefined ? {} : { maxTokens: model.maxTokens }),
        ...(Array.isArray(model.input) ? { vision: model.input.includes('image') } : {}),
        ...(typeof model.reasoning === 'boolean' ? { reasoning: model.reasoning } : {}),
      };
      return { ...automatic, ...current, customized: Object.entries(current).some(([key, value]) => value !== automatic.automatic?.[key as keyof typeof current]) };
    }),
  }));
}

export async function saveModelConnection(config: AppConfig, runtime: ModelRuntime, input: ModelConnectionInput, id?: string) {
  const document = read(config);
  const connectionId = id ?? `custom-${randomUUID()}`;
  const current = Object.hasOwn(document.providers, connectionId) ? document.providers[connectionId] : undefined;
  if (id && !current) throw new ApiError(404, 'model_connection_missing', t('errors.connectionMissing'));
  const savedUrl = current?.baseUrl ?? runtime.getModels(connectionId)[0]?.baseUrl;
  const savedKey = savedUrl && URL.parse(savedUrl)?.origin === new URL(input.baseUrl).origin ? current?.apiKey : undefined;
  document.providers[connectionId] = {
    ...current, name: input.name || new URL(input.baseUrl).hostname,
    baseUrl: input.baseUrl.replace(/\/+$/, ''), api: input.api,
    // Pi needs a key value to list models even for services that accept anonymous requests.
    apiKey: input.clearKey ? 'local' : input.key?.trim() || savedKey || 'local',
    models: input.models.map(model => {
      const known = knownModel(runtime, model.id, input.api, connectionId);
      const previous = { ...current?.models?.find(item => item.id === model.id) };
      if (model.reset) for (const key of ['contextWindow', 'maxTokens', 'input', 'inputLimits', 'reasoning', 'thinkingLevelMap']) delete previous[key];
      return {
        ...(known ? { name: known.name, contextWindow: known.contextWindow, maxTokens: known.maxTokens,
          input: known.input, inputLimits: known.inputLimits, reasoning: known.reasoning,
          thinkingLevelMap: known.thinkingLevelMap, cost: known.cost, compat: known.compat } : {}),
        ...previous, id: model.id,
        ...(model.contextWindow === undefined ? {} : { contextWindow: model.contextWindow }),
        ...(model.maxTokens === undefined ? {} : { maxTokens: model.maxTokens }),
        ...(model.vision === undefined ? {} : { input: model.vision ? ['text', 'image'] : ['text'] }),
        ...(model.reasoning === undefined ? {} : { reasoning: model.reasoning }),
      };
    }),
  };
  writeFileSync(path.join(config.piDir, 'models.json'), `${JSON.stringify(document, null, 2)}\n`, { mode: 0o600 });
  await runtime.refresh({ allowNetwork: false, providers: [connectionId] });
}

export async function removeModelConnection(config: AppConfig, runtime: ModelRuntime, id: string) {
  const document = read(config);
  if (!Object.hasOwn(document.providers, id)) throw new ApiError(404, 'model_connection_missing', t('errors.connectionMissing'));
  delete document.providers[id];
  writeFileSync(path.join(config.piDir, 'models.json'), `${JSON.stringify(document, null, 2)}\n`, { mode: 0o600 });
  await runtime.refresh({ allowNetwork: false, providers: [id] });
}

export async function discoverModels(config: AppConfig, runtime: ModelRuntime, input: ModelDiscoveryInput, signal: AbortSignal) {
  let key = input.clearKey ? '' : input.key?.trim();
  const origin = new URL(input.baseUrl).origin;
  if (!key && !input.clearKey && input.connectionId) {
    const { providers } = read(config);
    if (Object.hasOwn(providers, input.connectionId)) {
      const provider = providers[input.connectionId];
      const loadedUrl = runtime.getModels(input.connectionId)[0]?.baseUrl;
      if (loadedUrl && URL.parse(loadedUrl)?.origin === origin &&
        (!provider.baseUrl || URL.parse(provider.baseUrl)?.origin === origin))
        key = (await runtime.getAuth(input.connectionId, { signal }))?.auth.apiKey;
    }
  } else if (!key && !input.clearKey && input.speechConnectionId) {
    const target = new SpeechConnections(config).resolve(input.speechConnectionId);
    if (target.kind === 'custom' && new URL(target.baseUrl).origin === origin) key = target.key;
  }
  const headers: Record<string, string> = {};
  if (input.api === 'anthropic-messages') {
    headers['anthropic-version'] = '2023-06-01';
    if (key) headers['x-api-key'] = key;
  } else if (key) headers[input.api === 'google-generative-ai' ? 'x-goog-api-key' : 'Authorization'] =
    input.api === 'google-generative-ai' ? key : `Bearer ${key}`;
  const timeout = AbortSignal.timeout(config.timeouts.modelCatalogMs);
  let catalog: unknown;
  try {
    const response = await fetch(`${input.baseUrl.replace(/\/+$/, '')}/models`, {
      headers, redirect: key ? 'error' : 'follow', signal: AbortSignal.any([signal, timeout]),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new ApiError(502, 'model_discovery_failed', t('errors.discoveryStatus', {value0: response.status}));
    }
    catalog = await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (signal.aborted) throw new ApiError(408, 'request_cancelled', t('common.cancelled'));
    if (timeout.aborted || (error instanceof Error && error.name === 'TimeoutError'))
      throw new ApiError(504, 'model_discovery_timeout', t('errors.discoveryTimeout'));
    if (!(error instanceof SyntaxError)) throw new ApiError(502, 'model_discovery_failed', t('errors.discoveryNetwork'));
  }
  const schema = input.api === 'google-generative-ai'
    ? z.object({ models: z.array(z.object({ name: z.string() })) }).transform(data => data.models.map(model => model.name.replace(/^models\//, '')))
    : z.object({ data: z.array(z.object({ id: z.string() })) }).transform(data => data.data.map(model => model.id));
  const parsed = schema.safeParse(catalog);
  if (!parsed.success) throw new ApiError(502, 'model_catalog_invalid', t('errors.discoveryFormat'));
  return { models: [...new Set(parsed.data)].map(id => describe(id, knownModel(runtime, id, input.api, input.connectionId))) };
}
