import { text as t } from '@/app/i18n/server.mjs';
import "server-only";

import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { ModelRuntime } from "@earendil-works/pi-coding-agent";
import { z } from "zod";

import type { AppConfig } from "@/app/config.mjs";
import { speechProviders, speechProvider, type SynthesisSelection } from '@/app/speech/providers';
import { ApiError } from "@/shared/http/api-error";

import type { Authorization, ModelCatalog, ProviderSettings } from "../schema";
import { chatgptLogin } from "./chatgpt-login";
import { createModelRuntime, invalidateSubscriptionCatalog, modelCatalog, resolveModel, ModelAccessError, thinkingLevels } from '../runtime.mjs';
import { SpeechConnections, type SpeechTarget } from './speech-connections';
import type { SpeechConnectionInput, SpeechSettings } from '../schema';
import { listModelConnections } from './connections';

type Login = {
  snapshot: Authorization;
  controller: AbortController;
  done: Promise<void>;
  submit?: (url: string) => void;
};

const authorizationProviders: ProviderSettings['authorizationProviders'] = [
  { id: 'openai', name: 'ChatGPT', capabilities: ['text', 'speech'] },
];
const deepseek = speechProviders.deepseek;

function matchesProvider(runtime: ModelRuntime, provider: { providerId: string; origin: string }) {
  const models = runtime.getModels(provider.providerId);
  return models.length > 0 && models.every(model => URL.parse(model.baseUrl)?.origin === provider.origin);
}

function configuredSynthesisProviders(runtime: ModelRuntime) {
  return Object.values(speechProviders).filter(provider =>
    matchesProvider(runtime, provider) && runtime.hasConfiguredAuth(provider.providerId),
  );
}

function selectedSynthesis(providers: ReturnType<typeof configuredSynthesisProviders>, preferred: string | null) {
  return providers.find(provider => provider.providerId === preferred) ?? providers[0];
}

function authorizationProvider(id: string) {
  const provider = authorizationProviders.find(provider => provider.id === id);
  if (!provider) throw new ApiError(404, 'authorization_provider_missing', t('errors.authorizationProviderMissing'));
  return provider;
}

export class ModelProviders {
  private runtime?: Promise<ModelRuntime>;
  private login?: Login;

  private readonly speech: SpeechConnections;

  constructor(private readonly config: AppConfig) { this.speech = new SpeechConnections(config); }

  async speechSettings(): Promise<SpeechSettings> {
    const stored = this.speech.readSettings();
    const runtime = await this.getRuntime();
    const configured = configuredSynthesisProviders(runtime);
    const synthesis = selectedSynthesis(configured, stored.synthesisId);
    return { activeId: stored.activeId, connections: stored.connections,
      registeredInputs: configured.map(({ providerId: id, name, transcription }) => ({
        id, name, protocol: transcription.protocol, audioFormat: transcription.audioFormat, maxSeconds: transcription.maxSeconds,
      })),
      chatgpt: { connected: runtime.isUsingSubscription('openai'), model: stored.chatgptModel },
      synthesisId: synthesis?.providerId ?? null,
      synthesisProviders: configured.map(provider => ({
        providerId: provider.providerId, name: provider.name, textLimit: provider.textLimit,
        voice: stored.synthesis[provider.providerId] ?? provider.defaultVoice,
        voices: provider.voice.options.map(id => ({ id, name: t(`speech.voices.${id}`) })),
      })) };
  }

  async speechTarget(connectionId: string, signal?: AbortSignal): Promise<SpeechTarget> {
    const provider = speechProvider(connectionId);
    if (provider) {
      const runtime = await this.getRuntime();
      const key = matchesProvider(runtime, provider) && (await runtime.getAuth(provider.providerId, { signal }))?.auth.apiKey;
      if (!key) throw new ApiError(409, 'speech_not_connected', t('errors.speechProviderDisconnected', { name: provider.name }));
      return { kind: 'registered', protocol: provider.transcription.protocol, provider, key };
    }
    const target = this.speech.resolve(connectionId);
    return target.kind === 'chatgpt' ? { ...target, protocol: 'realtime', token: await this.speechAccessToken(signal) } : target;
  }

  async selectSpeech(id: string | null) {
    if (id === 'chatgpt' && !await this.speechAuthorization())
      throw new ApiError(409, 'chatgpt_not_connected', t('errors.chatgptDisconnected'));
    const provider = speechProvider(id);
    if (provider && !configuredSynthesisProviders(await this.getRuntime()).includes(provider))
      throw new ApiError(409, 'speech_not_connected', t('errors.speechProviderDisconnected', { name: provider.name }));
    this.speech.select(id);
    return this.speechSettings();
  }
  async createSpeech(input: SpeechConnectionInput) { this.speech.create(input); return this.speechSettings(); }
  async updateSpeech(id: string, input: SpeechConnectionInput) { this.speech.update(id, input); return this.speechSettings(); }
  async removeSpeech(id: string) { this.speech.remove(id); return this.speechSettings(); }
  async setChatgptModel(model: string) { this.speech.setChatgptModel(model); return this.speechSettings(); }
  async setSynthesis(selection: SynthesisSelection) { this.speech.setSynthesis(selection); return this.speechSettings(); }

  getRuntime() {
    this.runtime ??= createModelRuntime(this.config.piDir).then((runtime) => {
      const openai = runtime.getProvider("openai")!;
      const oauth = openai.auth.oauth!;
      runtime.registerNativeProvider({
        ...openai,
        auth: {
          ...openai.auth,
          oauth: {
            ...oauth,
            login: chatgptLogin(path.join(this.config.piDir, "auth.json")),
          },
        },
      });
      return runtime;
    });
    return this.runtime;
  }

  async resolve(id: string, signal?: AbortSignal) {
    const runtime = await this.getRuntime();
    try { return { runtime, model: await resolveModel(runtime, id, signal, this.config.timeouts.modelCatalogMs) }; }
    catch (error) {
      if (error instanceof ModelAccessError) throw new ApiError(error.status, error.code, error.message);
      throw error;
    }
  }

  async list(signal: AbortSignal, refresh = false): Promise<ModelCatalog> {
    const runtime = await this.getRuntime();
    if (signal.aborted) throw new ApiError(408, 'request_cancelled', t('common.cancelled'));
    if (refresh) invalidateSubscriptionCatalog(runtime, true);
    const catalog = await modelCatalog(runtime, signal, this.config.timeouts.modelCatalogMs);
    if (signal.aborted) throw new ApiError(408, 'request_cancelled', t('common.cancelled'));
    return { ...catalog, models: catalog.models.map(model => ({
      id: `${model.provider}/${model.id}`, name: model.name, provider: model.provider,
      input: model.input, thinkingLevels: thinkingLevels(model),
    })) };
  }

  async speechAuthorization() {
    const runtime = await this.getRuntime();
    return runtime.isUsingSubscription("openai");
  }

  async synthesisTarget(signal: AbortSignal) {
    const { synthesis, synthesisId } = this.speech.readSettings();
    const runtime = await this.getRuntime();
    const provider = selectedSynthesis(configuredSynthesisProviders(runtime), synthesisId);
    const auth = provider && await runtime.getAuth(provider.providerId, { signal });
    if (!auth?.auth.apiKey) throw new ApiError(409, 'synthesis_not_connected', t('errors.synthesisDisconnected'));
    const { providerId } = provider;
    return { providerId, key: auth.auth.apiKey, textLimit: provider.textLimit, voice: synthesis[providerId] ?? provider.defaultVoice };
  }

  async connectDeepseek(key: string, activateSpeech: boolean, signal: AbortSignal) {
    const runtime = await this.getRuntime();
    if (!matchesProvider(runtime, deepseek)) throw new ApiError(409, 'deepseek_endpoint_conflict', t('errors.deepseekEndpoint'));
    const timeout = AbortSignal.timeout(this.config.timeouts.modelCatalogMs);
    let response: Response;
    try {
      response = await fetch(`${deepseek.origin}/v1/models`, {
        headers: { Authorization: `Bearer ${key}` }, redirect: 'error',
        signal: AbortSignal.any([signal, timeout]),
      });
    } catch (error) {
      if (signal.aborted) throw new ApiError(408, 'request_cancelled', t('common.cancelled'));
      if (timeout.aborted || (error instanceof Error && error.name === 'TimeoutError'))
        throw new ApiError(504, 'model_discovery_timeout', t('errors.discoveryTimeout'));
      throw new ApiError(502, 'deepseek_unreachable', t('errors.discoveryNetwork'));
    }
    await response.body?.cancel();
    if (!response.ok) throw new ApiError(502, 'deepseek_connection_failed', t('errors.discoveryStatus', { value0: response.status }));
    await runtime.login('deepseek', 'api_key', { signal, prompt: async () => key, notify() {} });
    this.speech.select('deepseek', activateSpeech ? 'always' : 'if-empty');
    return this.settings();
  }

  async speechAccessToken(signal?: AbortSignal) {
    const runtime = await this.getRuntime();
    if (!runtime.isUsingSubscription("openai"))
      throw new ApiError(
        409,
        "chatgpt_not_connected",
        t('errors.chatgptDisconnected'),
      );
    const auth = await runtime.getAuth("openai", { signal });
    if (!auth?.auth.apiKey)
      throw new ApiError(
        409,
        "chatgpt_not_connected",
        t('errors.chatgptUnavailable'),
      );
    return auth.auth.apiKey;
  }

  async settings(): Promise<ProviderSettings> {
    const runtime = await this.getRuntime();
    const credentials = await runtime.listCredentials();
    return {
      keyProviders: Object.values(speechProviders).map(({ providerId: id, name, keyEndpoint: endpoint }) => ({ id, name, endpoint })),
      authorizationProviders,
      connections: listModelConnections(this.config, runtime),
      providers: runtime
        .getProviders()
        .filter(
          (provider) =>
            runtime.hasConfiguredAuth(provider.id),
        )
        .map((provider) => ({
          id: provider.id,
          name: provider.name,
          connected: true,
          subscription: runtime.isUsingSubscription(provider.id),
          canDisconnect: credentials.some(
            (credential) => credential.providerId === provider.id &&
              (credential.type === 'oauth' || (speechProvider(provider.id) && credential.type === 'api_key')),
          ),
        })),
      authorization: this.login?.snapshot ?? null,
    };
  }

  private active() {
    return (
      this.login &&
      ["starting", "waiting", "exchanging"].includes(this.login.snapshot.status)
    );
  }

  private deviceId() {
    const file = path.join(this.config.piDir, "device-id.json");
    if (existsSync(file))
      return z.uuid().parse(JSON.parse(readFileSync(file, "utf8")));
    const id = randomUUID();
    writeFileSync(file, JSON.stringify(id), { mode: 0o600 });
    return id;
  }

  async connect(providerId: string, id: string) {
    authorizationProvider(providerId);
    const runtime = await this.getRuntime();
    if (this.login?.snapshot.id === id && this.login.snapshot.providerId === providerId) return this.login.snapshot;
    if (this.active())
      throw new ApiError(
        409,
        "authorization_busy",
        t('errors.authorizationBusy'),
      );
    const deviceId = this.deviceId();
    const login: Login = {
      snapshot: {
        id,
        providerId,
        status: "starting",
        url: null,
        manualInput: false,
        error: null,
      },
      controller: new AbortController(),
      done: Promise.resolve(),
    };
    this.login = login;
    login.done = runtime
      .login(
        providerId,
        "oauth",
        {
          signal: login.controller.signal,
          notify(event) {
            if (event.type === "auth_url") {
              login.snapshot = {
                ...login.snapshot,
                status: "waiting",
                url: event.url,
              };
            } else if (event.type === "progress") {
              login.snapshot = {
                ...login.snapshot,
                status: "exchanging",
                manualInput: false,
              };
            }
          },
          prompt(prompt) {
            return new Promise<string>((resolve, reject) => {
              const signal = prompt.signal ?? login.controller.signal;
              const abort = () => {
                login.submit = undefined;
                reject(signal.reason);
              };
              if (signal.aborted) return abort();
              signal.addEventListener("abort", abort, { once: true });
              login.snapshot = { ...login.snapshot, manualInput: true };
              login.submit = (url) => {
                signal.removeEventListener("abort", abort);
                login.submit = undefined;
                login.snapshot = { ...login.snapshot, manualInput: false };
                resolve(url);
              };
            });
          },
        },
        { getDeviceId: () => deviceId },
      )
      .then(() => {
        if (providerId === 'openai') {
          invalidateSubscriptionCatalog(runtime);
          this.speech.select('chatgpt', 'if-empty');
        }
        login.snapshot = {
          ...login.snapshot,
          status: "connected",
          url: null,
          manualInput: false,
        };
      })
      .catch((error: unknown) => {
        login.snapshot = {
          ...login.snapshot,
          status: login.controller.signal.aborted ? "cancelled" : "failed",
          url: null,
          manualInput: false,
          error: login.controller.signal.aborted
            ? null
            : error instanceof Error
              ? error.message
              : t('errors.chatgptConnection'),
        };
      });
    return login.snapshot;
  }

  async cancel(providerId: string, id: string) {
    if (this.login?.snapshot.id !== id || this.login.snapshot.providerId !== providerId)
      throw new ApiError(
        409,
        "authorization_changed",
        t('errors.authorizationChanged'),
      );
    if (this.active()) this.login.controller.abort();
    await this.login.done;
    return this.login.snapshot;
  }

  submit(providerId: string, id: string, url: string) {
    if (this.login?.snapshot.id !== id || this.login.snapshot.providerId !== providerId || !this.login.submit)
      throw new ApiError(
        409,
        "authorization_not_waiting",
        t('errors.callbackNotWaiting'),
      );
    this.login.submit(url);
    return this.login.snapshot;
  }

  async disconnect(providerId: string) {
    const registered = speechProvider(providerId);
    if (registered) {
      const runtime = await this.getRuntime();
      await runtime.logout(providerId);
      if (this.speech.readSettings().activeId === providerId && !configuredSynthesisProviders(runtime).includes(registered)) this.speech.select(null);
      return this.settings();
    }
    authorizationProvider(providerId);
    if (this.active() && this.login!.snapshot.providerId === providerId)
      await this.cancel(providerId, this.login!.snapshot.id);
    const runtime = await this.getRuntime();
    await runtime.logout(providerId);
    if (providerId === 'openai') {
      invalidateSubscriptionCatalog(runtime);
      if (this.speech.readSettings().activeId === 'chatgpt') this.speech.select(null);
    }
    if (this.login?.snapshot.providerId === providerId) this.login = undefined;
    return this.settings();
  }
}
