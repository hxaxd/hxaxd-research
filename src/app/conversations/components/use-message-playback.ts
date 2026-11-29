import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { useSpeechSettings } from '@/app/models/use-speech-settings';
import { fitsSpeechLimit } from '@/app/speech/providers';
import { apiErrorSchema } from '@/shared/http/api-error';

export type Playback = { id: string } & (
  { status: 'loading' } | { status: 'ready'; url: string } | { status: 'failed'; message: string; retryText?: string }
);

export function useMessagePlayback() {
  const t = useTranslations();
  const { settings: speech } = useSpeechSettings();
  const synthesis = speech?.synthesisProviders.find(provider => provider.providerId === speech.synthesisId);
  const [playback, setPlayback] = useState<Playback | null>(null);
  const playbackResources = useRef<{ request: AbortController; url?: string } | null>(null);
  const releasePlayback = useCallback(() => {
    const resources = playbackResources.current;
    if (!resources) return;
    resources.request.abort();
    if (resources.url) URL.revokeObjectURL(resources.url);
    playbackResources.current = null;
  }, []);
  useEffect(() => releasePlayback, [releasePlayback]);
  const readAloud = useCallback(async (id: string, text: string) => {
    releasePlayback();
    if (!synthesis) return;
    if (!fitsSpeechLimit(text, synthesis.textLimit)) {
      setPlayback({ id, status: 'failed', message: t('speech.selectShorter') });
      return;
    }
    const request = new AbortController();
    const resources: NonNullable<typeof playbackResources.current> = { request };
    playbackResources.current = resources;
    setPlayback({ id, status: 'loading' });
    try {
      const response = await fetch('/api/speech/synthesis', {
        method: 'POST', signal: request.signal, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (!response.ok) {
        const error = apiErrorSchema.safeParse(await response.json().catch(() => null));
        request.signal.throwIfAborted();
        setPlayback({ id, status: 'failed', message: error.success ? error.data.error.message : t('errors.speechResponse'),
          retryText: response.status >= 500 || [408, 429].includes(response.status) ? text : undefined });
        return;
      }
      const audio = await response.blob();
      request.signal.throwIfAborted();
      resources.url = URL.createObjectURL(audio);
      setPlayback({ id, status: 'ready', url: resources.url });
    } catch (error) {
      if (!request.signal.aborted) setPlayback({ id, status: 'failed', message: (error as Error).message, retryText: text });
    }
  }, [releasePlayback, synthesis, t]);

  const stopPlayback = useCallback(() => {
    releasePlayback();
    setPlayback(null);
  }, [releasePlayback]);
  const failPlayback = useCallback((id: string) => {
    releasePlayback();
    setPlayback({ id, status: 'failed', message: t('errors.playbackFailed') });
  }, [releasePlayback, t]);
  return { canRead: !!synthesis, playback, readAloud, stopPlayback, failPlayback };
}
