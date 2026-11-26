'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { requestJson } from '@/shared/http/request-json';
import type { SpeechSettings } from './schema';

const initial: { settings: SpeechSettings | null; error: string } = { settings: null, error: '' };
let snapshot = initial;
let pending: AbortController | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const getSnapshot = () => snapshot;
const getServerSnapshot = () => initial;

function publish(next: typeof initial) {
  snapshot = next;
  for (const listener of listeners) listener();
}

export function publishSpeechSettings(settings: SpeechSettings) {
  pending?.abort();
  pending = undefined;
  publish({ settings, error: '' });
}

function refreshSpeechSettings() {
  pending?.abort();
  const controller = new AbortController();
  pending = controller;
  const { signal } = controller;
  return requestJson<SpeechSettings>('/api/speech', { signal })
    .then(settings => { if (!signal.aborted) publish({ settings, error: '' }); })
    .catch((error: Error) => { if (!signal.aborted) publish({ ...snapshot, error: error.message }); })
    .finally(() => { if (pending === controller) pending = undefined; });
}

export function useSpeechSettings() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  useEffect(() => { if (!snapshot.settings && !pending) void refreshSpeechSettings(); }, []);
  return { ...state, refresh: refreshSpeechSettings };
}
