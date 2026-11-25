import 'server-only';
import { text as t } from '@/app/i18n/server.mjs';

import { z } from 'zod';
import type { AppConfig } from '@/app/config.mjs';

import { ApiError } from '@/shared/http/api-error';

import type { FileSpeechTarget, RealtimeSpeechTarget, SpeechTarget } from '@/app/models/server/speech-connections';
import type { SpeechRealtimeSession } from '../schema';
import { monoPcmWav, pcmBytesPerSample, pcmSampleRate } from '../wav';
import { requestSpeech } from './upstream';

const secretSchema = z.object({ value: z.string().min(1) });
const transcriptSchema = z.object({ text: z.string() });

function transcriptionSession(model: string): SpeechRealtimeSession['session'] {
  return {
    type: 'transcription' as const,
    audio: {
      input: {
        format: { type: 'audio/pcm' as const, rate: pcmSampleRate },
        transcription: { model },
        turn_detection: null,
      },
    },
  };
}

async function readJson<T>(response: Response, schema: z.ZodType<T>) {
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(502, 'speech_response_invalid', t('errors.speechResponse'));
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success)
    throw new ApiError(502, 'speech_response_invalid', t('errors.speechResponseFormat'));
  return parsed.data;
}

async function mintSecret(
  target: RealtimeSpeechTarget,
  signal: AbortSignal,
  timeoutMs: number,
) {
  const baseUrl = target.kind === 'chatgpt' ? 'https://api.openai.com/v1' : target.baseUrl;
  const key = target.kind === 'chatgpt' ? target.token : target.key;
  const response = await requestSpeech(
    `${baseUrl}/realtime/client_secrets`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        expires_after: { anchor: 'created_at', seconds: 120 },
        session: transcriptionSession(target.model),
      }),
    },
    key, timeoutMs,
    signal,
  );
  return (await readJson(response, secretSchema)).value;
}

export async function realtimeSession(target: RealtimeSpeechTarget, signal: AbortSignal, timeouts: AppConfig['timeouts']): Promise<SpeechRealtimeSession> {
  const key = await mintSecret(target, signal, timeouts.speechSecretMs);
  const baseUrl = target.kind === 'chatgpt' ? 'https://api.openai.com/v1' : target.baseUrl;
  const url = new URL(`${baseUrl}/realtime`);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.searchParams.set('intent', 'transcription');
  return { url: url.toString(), key, session: transcriptionSession(target.model), timeoutMs: timeouts.speechRealtimeMs };
}

export async function fileTranscript(
  target: FileSpeechTarget,
  audio: Blob,
  filename: string,
  signal: AbortSignal,
  timeouts: AppConfig['timeouts'],
) {
  if (target.kind === 'registered' && audio.size > target.provider.transcription.maxBytes)
    throw new ApiError(413, 'speech_audio_too_large', t('errors.speechAudioSize', {
      name: target.provider.name, size: target.provider.transcription.maxBytes / (1024 * 1024),
    }));
  const form = new FormData();
  if (target.kind === 'custom') form.set('model', target.model);
  form.set('file', audio, filename);
  const url = target.kind === 'registered' ? new URL(target.provider.transcription.path, target.provider.origin).href : `${target.baseUrl}/audio/transcriptions`;
  const response = await requestSpeech(
    url,
    { method: 'POST', body: form, redirect: target.kind === 'registered' ? 'error' : undefined },
    target.key,
    timeouts.speechTranscriptionMs,
    signal,
  );
  return (await readJson(response, transcriptSchema)).text;
}

function silentWav() {
  const rate = 16000;
  return monoPcmWav([new ArrayBuffer(rate * pcmBytesPerSample)], rate);
}

export async function testTarget(target: SpeechTarget, signal: AbortSignal, timeouts: AppConfig['timeouts']) {
  if (target.protocol === 'realtime') {
    await mintSecret(target, signal, timeouts.speechProbeMs);
    return t('speech.realtimeAvailable');
  }
  await fileTranscript(target, silentWav(), 'silence.wav', signal, timeouts);
  return t('speech.fileAvailable');
}
