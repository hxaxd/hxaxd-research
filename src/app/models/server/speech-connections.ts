import 'server-only';
import { text as t } from '@/app/i18n/server.mjs';

import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { z } from 'zod';
import stripJsonComments from 'strip-json-comments';

import type { AppConfig } from '@/app/config.mjs';
import { ApiError } from '@/shared/http/api-error';
import { speechProvider, synthesisPreferencesSchema, type RegisteredSpeechProvider, type SynthesisSelection } from '@/app/speech/providers';

import {
  speechConnectionInputSchema,
  type SpeechConnection,
  type SpeechConnectionInput,
  type SpeechProtocol,
} from '../schema';

const defaultChatgptModel = 'gpt-live-transcribe';

const storedConnectionSchema = speechConnectionInputSchema
  .omit({ clearKey: true })
  .extend({ id: z.string() });

const storedSchema = z.object({
  activeId: z.string().nullable(),
  chatgptModel: z.string(),
  synthesisId: z.string().nullable().default(null),
  synthesis: synthesisPreferencesSchema.default({}),
  connections: z.array(storedConnectionSchema),
});

type Stored = z.infer<typeof storedSchema>;
type StoredConnection = Stored['connections'][number];

type CustomSpeechTarget<Protocol extends SpeechProtocol> = {
  kind: 'custom';
  protocol: Protocol;
  baseUrl: string;
  model: string;
  key?: string;
};

export type RealtimeSpeechTarget = { kind: 'chatgpt'; protocol: 'realtime'; model: string; token: string }
  | CustomSpeechTarget<'realtime'>;
export type FileSpeechTarget = { kind: 'registered'; protocol: 'file'; provider: RegisteredSpeechProvider; key: string }
  | CustomSpeechTarget<'file'>;
export type SpeechTarget = RealtimeSpeechTarget | FileSpeechTarget;

function normalizeBaseUrl(value: string) {
  const url = new URL(value);
  url.pathname = url.pathname.replace(/\/+$/, '');
  return url.toString().replace(/\/$/, '');
}

function publicConnection(connection: StoredConnection): SpeechConnection {
  return {
    id: connection.id,
    name: connection.name,
    protocol: connection.protocol,
    baseUrl: connection.baseUrl,
    model: connection.model,
    hasKey: Boolean(connection.key),
  };
}

export class SpeechConnections {
  constructor(private readonly config: AppConfig) {}

  get file() {
    return path.join(this.config.dataDir, 'speech.json');
  }

  private read(): Stored {
    if (!existsSync(this.file))
      return { activeId: null, chatgptModel: defaultChatgptModel, synthesis: {}, synthesisId: null, connections: [] };
    let parsed: unknown;
    try {
      parsed = JSON.parse(stripJsonComments(readFileSync(this.file, 'utf8').replace(/^\uFEFF/, '')));
    } catch {
      throw new ApiError(500, 'speech_config_invalid', t('errors.speechParse'));
    }
    const result = storedSchema.safeParse(parsed);
    if (!result.success)
      throw new ApiError(500, 'speech_config_invalid', t('errors.speechFormat'));
    return result.data;
  }

  private write(data: Stored) {
    writeFileSync(this.file, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  }

  readSettings() {
    const data = this.read();
    return {
      activeId: data.activeId,
      chatgptModel: data.chatgptModel,
      synthesis: data.synthesis, synthesisId: data.synthesisId,
      connections: data.connections.map(publicConnection),
    };
  }

  resolve(connectionId: string) {
    const data = this.read();
    if (connectionId === 'chatgpt') return { kind: 'chatgpt' as const, model: data.chatgptModel };
    const connection = data.connections.find((item) => item.id === connectionId);
    if (!connection)
      throw new ApiError(404, 'speech_connection_missing', t('errors.speechMissing'));
    return {
      kind: 'custom' as const,
      protocol: connection.protocol,
      baseUrl: connection.baseUrl,
      model: connection.model,
      ...(connection.key ? { key: connection.key } : {}),
    };
  }

  select(activeId: string | null, mode: 'always' | 'if-empty' = 'always') {
    const data = this.read();
    if (mode === 'if-empty' && data.activeId !== null) return;
    if (activeId !== null && activeId !== 'chatgpt' && !speechProvider(activeId) && !data.connections.some((item) => item.id === activeId))
      throw new ApiError(404, 'speech_connection_missing', t('errors.speechMissing'));
    this.write({ ...data, activeId });
  }

  setChatgptModel(model: string) {
    const data = this.read();
    this.write({ ...data, chatgptModel: model });
  }

  setSynthesis({ providerId, voice }: SynthesisSelection) {
    const data = this.read();
    this.write({ ...data, synthesisId: providerId, synthesis: { ...data.synthesis, [providerId]: voice } });
  }

  create(input: SpeechConnectionInput) {
    const data = this.read();
    const connection: StoredConnection = {
      id: randomUUID(),
      name: input.name || new URL(input.baseUrl).hostname,
      protocol: input.protocol,
      baseUrl: normalizeBaseUrl(input.baseUrl),
      model: input.model,
      ...(input.key?.trim() ? { key: input.key.trim() } : {}),
    };
    this.write({
      ...data,
      activeId: connection.id,
      connections: [...data.connections, connection],
    });
  }

  update(id: string, input: SpeechConnectionInput) {
    const data = this.read();
    const current = data.connections.find((item) => item.id === id);
    if (!current)
      throw new ApiError(404, 'speech_connection_missing', t('errors.speechMissing'));
    const savedKey = new URL(current.baseUrl).origin === new URL(input.baseUrl).origin ? current.key : undefined;
    const key = input.clearKey ? undefined : input.key?.trim() || savedKey;
    const connection: StoredConnection = {
      id,
      name: input.name || new URL(input.baseUrl).hostname,
      protocol: input.protocol,
      baseUrl: normalizeBaseUrl(input.baseUrl),
      model: input.model,
      ...(key ? { key } : {}),
    };
    this.write({
      ...data,
      connections: data.connections.map((item) => (item.id === id ? connection : item)),
    });
  }

  remove(id: string) {
    const data = this.read();
    if (!data.connections.some((item) => item.id === id))
      throw new ApiError(404, 'speech_connection_missing', t('errors.speechMissing'));
    this.write({
      ...data,
      connections: data.connections.filter((item) => item.id !== id),
      activeId: data.activeId === id ? null : data.activeId,
    });
  }
}
