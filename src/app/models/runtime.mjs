import { text as t } from '../i18n/server.mjs';
import path from 'node:path';
import { addAbortListener } from 'node:events';
import { getSupportedThinkingLevels } from '@earendil-works/pi-ai';
import { ModelRuntime } from '@earendil-works/pi-coding-agent';
import { z } from 'zod';

const catalogSchema = z.object({ models: z.array(z.object({
  slug: z.string(), display_name: z.string(), visibility: z.string(),
})) });

const catalogTtlMs = 30_000;
/** @type {WeakMap<ModelRuntime, { token: string, controller: AbortController, expires: number, result: Promise<z.infer<typeof catalogSchema>> }>} */
const subscriptionCatalogs = new WeakMap();

/** @param {ModelRuntime} runtime @param {boolean} [keepPending] */
export function invalidateSubscriptionCatalog(runtime, keepPending = false) {
  const entry = subscriptionCatalogs.get(runtime);
  if (keepPending && entry?.expires === Infinity) return;
  subscriptionCatalogs.delete(runtime);
  entry?.controller.abort();
}

export class ModelAccessError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** @param {string} piDir @param {AbortSignal} [signal] */
export async function createModelRuntime(piDir, signal) {
  const runtime = await ModelRuntime.create({
    authPath: path.join(piDir, 'auth.json'), modelsPath: path.join(piDir, 'models.json'), signal,
    builtinAuthContext: { env: async () => undefined, fileExists: async () => false },
  });
  const openai = runtime.getProvider('openai');
  const oauth = openai.auth.oauth;
  runtime.registerNativeProvider({ ...openai, auth: { ...openai.auth, oauth: {
    ...oauth,
    async refresh(credential, signal) {
      const refreshed = await oauth.refresh(credential, signal);
      invalidateSubscriptionCatalog(runtime);
      return { ...credential, ...refreshed };
    },
  } } });
  return runtime;
}

/** @param {string} token @param {AbortSignal} signal */
async function fetchSubscriptionCatalog(token, signal) {
  const response = await fetch('https://api.openai.com/v1/models', {
    headers: { Authorization: `Bearer ${token}` }, signal,
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new ModelAccessError(502, 'model_catalog_failed', t('errors.catalogStatus', {value0: response.status}));
  }
  const catalog = catalogSchema.safeParse(await response.json());
  if (!catalog.success) throw new ModelAccessError(502, 'model_catalog_invalid', t('errors.catalogFormat'));
  return catalog.data;
}

/** @param {ModelRuntime} runtime @param {string} token @param {number} timeoutMs */
function subscriptionCatalog(runtime, token, timeoutMs) {
  const cached = subscriptionCatalogs.get(runtime);
  if (cached?.token === token && Date.now() < cached.expires) return cached.result;
  invalidateSubscriptionCatalog(runtime);
  const controller = new AbortController();
  const entry = {
    token, controller, expires: Infinity,
    result: fetchSubscriptionCatalog(token, AbortSignal.any([controller.signal, AbortSignal.timeout(timeoutMs)]))
      .then(catalog => {
        controller.signal.throwIfAborted();
        entry.expires = Date.now() + catalogTtlMs;
        return catalog;
      }).catch(error => {
        if (subscriptionCatalogs.get(runtime) === entry) subscriptionCatalogs.delete(runtime);
        throw error;
      }),
  };
  void entry.result.catch(() => {});
  subscriptionCatalogs.set(runtime, entry);
  return entry.result;
}

/** @param {ModelRuntime} runtime @param {string} provider @param {AbortSignal} [signal] */
async function availableModels(runtime, provider, signal, timeoutMs = 15000) {
  const models = [...await runtime.getAvailable(provider, { signal })];
  signal?.throwIfAborted();
  if (provider !== 'openai' || !runtime.isUsingSubscription(provider)) return models;
  const auth = await runtime.getAuth(provider, { signal });
  signal?.throwIfAborted();
  const token = auth?.auth.apiKey;
  if (!token) throw new ModelAccessError(409, 'chatgpt_not_connected', t('errors.chatgptUnavailable'));
  const result = subscriptionCatalog(runtime, token, timeoutMs);
  // A cancelled turn stops waiting without cancelling the request shared by other callers.
  const cancelled = Promise.withResolvers();
  void cancelled.promise.catch(() => {});
  const listener = signal && addAbortListener(signal, () => cancelled.reject(signal.reason));
  try {
    const catalog = signal ? await Promise.race([result, cancelled.promise]) : await result;
    signal?.throwIfAborted();
    if (!runtime.isUsingSubscription(provider)) return [];
    const known = new Map(models.map(model => [model.id, model]));
    return catalog.models.flatMap(entry => {
      const model = known.get(entry.slug);
      return entry.visibility === 'list' && model ? [{ ...model, name: entry.display_name }] : [];
    });
  } finally {
    listener?.[Symbol.dispose]();
  }
}

/** @param {ModelRuntime} runtime @param {string} id @param {AbortSignal} [signal] */
export async function resolveModel(runtime, id, signal, timeoutMs = 15000) {
  const models = await availableModels(runtime, id.slice(0, id.indexOf('/')), signal, timeoutMs);
  const model = models.find(model => `${model.provider}/${model.id}` === id);
  if (!model) throw new ModelAccessError(503, 'model_unavailable', t('errors.modelUnavailable', {value0: id}));
  return model;
}

/** @param {ModelRuntime} runtime @param {AbortSignal} [signal] */
export async function modelCatalog(runtime, signal, timeoutMs = 15000) {
  const results = await Promise.all(runtime.getProviders()
    .filter(provider => runtime.hasConfiguredAuth(provider.id))
    .map(async provider => {
      try { return { models: await availableModels(runtime, provider.id, signal, timeoutMs), issues: [] }; }
      catch (error) { return { models: [], issues: [{ provider: provider.id, message: error.message }] }; }
    }));
  const error = runtime.getError();
  return { models: results.flatMap(result => result.models), issues: [
    ...(error ? [{ provider: 'configuration', message: error }] : []),
    ...results.flatMap(result => result.issues),
  ] };
}

export { getSupportedThinkingLevels as thinkingLevels };
