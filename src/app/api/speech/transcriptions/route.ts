import { text as t } from '@/app/i18n/server.mjs';
import { handleApiRequest, parseInput } from '@/app/api/handle-request';
import { speechConnectionRefSchema } from '@/app/models/schema';
import { getAppRuntime } from '@/app/runtime';
import { ApiError } from '@/shared/http/api-error';

export const runtime = 'nodejs';


export function POST(request: Request) {
  return handleApiRequest(request, async () => {
    const app = getAppRuntime();
    const maxAudio = app.config.files.audioBytes;
    const length = Number(request.headers.get('content-length') ?? 0);
    if (length > maxAudio)
      throw new ApiError(413, 'speech_audio_too_large', t('errors.audioSize'));
    const form = await request.formData().catch(() => {
      throw new ApiError(400, 'speech_audio_missing', t('errors.audioRead'));
    });
    const { connectionId } = parseInput(speechConnectionRefSchema, {
      connectionId: form.get('connectionId'),
    });
    const audio = form.get('audio');
    if (!(audio instanceof File) || audio.size === 0)
      throw new ApiError(400, 'speech_audio_missing', t('errors.audioMissing'));
    if (audio.size > maxAudio)
      throw new ApiError(413, 'speech_audio_too_large', t('errors.audioSize'));
    const text = await app.speech.transcribe(
      connectionId,
      audio,
      audio.name,
      request.signal,
    );
    return { text };
  });
}
