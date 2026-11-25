import type { useTranslations } from 'use-intl';

import type { SpeechSettings } from './schema';

export type ActiveSpeech = {
  id: string;
  name: string;
} & ({ protocol: 'realtime' } | { protocol: 'file'; audioFormat: 'media' } | { protocol: 'file'; audioFormat: 'wav'; maxSeconds: number });

export function activeSpeech(settings: SpeechSettings | null, t: ReturnType<typeof useTranslations>): ActiveSpeech | null {
  if (!settings?.activeId) return null;
  const registered = settings.registeredInputs.find(input => input.id === settings.activeId);
  if (registered) return registered;
  if (settings.activeId === 'chatgpt')
    return settings.chatgpt.connected
      ? {
          id: 'chatgpt',
          name: t('models.chatgptAuth'),
          protocol: 'realtime',
        }
      : null;
  const connection = settings.connections.find(
    (item) => item.id === settings.activeId,
  );
  if (!connection) return null;
  const { id, name, protocol } = connection;
  return protocol === 'file' ? { id, name, protocol, audioFormat: 'media' } : { id, name, protocol };
}

export function speechUnavailable(settings: SpeechSettings | null, t: ReturnType<typeof useTranslations>) {
  if (!settings) return t('speech.settingsLoading');
  if (!settings.activeId) return t('speech.noSelection');
  if (settings.activeId === 'chatgpt') return t('speech.chatgptDisconnected');
  return t('speech.unavailable');
}
