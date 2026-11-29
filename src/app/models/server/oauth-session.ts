import 'server-only';

import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { ModelRuntime } from '@earendil-works/pi-coding-agent';
import { z } from 'zod';

import { text as t } from '@/app/i18n/server.mjs';
import { ApiError } from '@/shared/http/api-error';

import type { Authorization, ProviderSettings } from '../schema';
import { invalidateSubscriptionCatalog } from '../runtime.mjs';

type Login = {
  snapshot: Authorization;
  controller: AbortController;
  done: Promise<void>;
  submit?: (url: string) => void;
};

export const authorizationProviders: ProviderSettings['authorizationProviders'] = [
  { id: 'openai', name: 'ChatGPT', capabilities: ['text', 'speech'] },
];

function requireAuthorizationProvider(id: string) {
  const provider = authorizationProviders.find(provider => provider.id === id);
  if (!provider) throw new ApiError(404, 'authorization_provider_missing', t('errors.authorizationProviderMissing'));
}

export class OAuthSession {
  private login?: Login;

  constructor(
    private readonly piDir: string,
    private readonly getRuntime: () => Promise<ModelRuntime>,
    private readonly onConnected: () => void,
    private readonly onDisconnected: () => void,
  ) {}

  get snapshot() { return this.login?.snapshot ?? null; }

  private active() {
    return (
      this.login &&
      ["starting", "waiting", "exchanging"].includes(this.login.snapshot.status)
    );
  }

  private deviceId() {
    const file = path.join(this.piDir, "device-id.json");
    try {
      return z.uuid().parse(JSON.parse(readFileSync(file, "utf8")));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    const id = randomUUID();
    writeFileSync(file, JSON.stringify(id), { mode: 0o600 });
    return id;
  }

  async connect(providerId: string, id: string) {
    requireAuthorizationProvider(providerId);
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
        invalidateSubscriptionCatalog(runtime);
        this.onConnected();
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
    requireAuthorizationProvider(providerId);
    const login = this.login;
    if (login?.snapshot.providerId === providerId && this.active()) await this.cancel(providerId, login.snapshot.id);
    const runtime = await this.getRuntime();
    await runtime.logout(providerId);
    invalidateSubscriptionCatalog(runtime);
    this.onDisconnected();
    if (this.login?.snapshot.providerId === providerId) this.login = undefined;
  }
}
