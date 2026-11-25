'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { requestJson } from '@/shared/http/request-json';
import type { SpeechSettings } from './schema';

const initial: { settings: SpeechSettings | null; error: string } = { settings: null, error: '' };
let snapshot = initial;
let pending: { controller: AbortController; promise: Promise<void> } | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const getSnapshot = () => snapshot;
const getServerSnapshot = () => initial;

function publish(next: typeof initial) {
  snapshot = next;
  for (const listener of listeners) listener();
}

export function publishSpeechSettings(settings: SpeechSettings) {
  pending?.controller.abort();
  pending = undefined;
  publish({ settings, error: '' });
}

function refreshSpeechSettings() {
  if (pending) return pending.promise;
  const controller = new AbortController();
  const { signal } = controller;
  const promise = requestJson<SpeechSettings>('/api/speech', { signal })
    .then(settings => { if (!signal.aborted) publish({ settings, error: '' }); })
    .catch((error: Error) => { if (!signal.aborted) publish({ ...snapshot, error: error.message }); })
    .finally(() => { if (pending?.controller === controller) pending = undefined; });
  pending = { controller, promise };
  return promise;
}

export function useSpeechSettings() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  useEffect(() => { void refreshSpeechSettings(); }, []);
  return { ...state, refresh: refreshSpeechSettings };
}
