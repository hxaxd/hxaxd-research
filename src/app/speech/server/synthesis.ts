import 'server-only';

import { text as t } from '@/app/i18n/server.mjs';
import { ApiError } from '@/shared/http/api-error';

import { speechProviders } from '../providers';
import { requestSpeech } from './upstream';

async function synthesizeDeepseek({ key, voice }: { key: string; voice: string }, text: string, timeoutMs: number, signal: AbortSignal) {
  const response = await requestSpeech(`${speechProviders.deepseek.origin}/v1/tools/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice_id: voice, format: 'wav' }),
    redirect: 'error',
  }, key, timeoutMs, signal);
  if (!response.body || !response.headers.get('content-type')?.startsWith('audio/wav')) {
    await response.body?.cancel();
    throw new ApiError(502, 'speech_response_invalid', t('errors.speechResponseFormat'));
  }
  return new Response(response.body, { headers: { 'Content-Type': 'audio/wav' } });
}

export const synthesisAdapters = {
  [speechProviders.deepseek.providerId]: synthesizeDeepseek,
};
