'use client';

import { useSyncExternalStore } from 'react';

import { readPreference } from '@/app/settings/browser-preferences';
import { startupCookie } from '../startup';

type SendShortcut = 'auto' | 'enter' | 'modifier';
type Startup = 'resume' | 'choose';
const eventName = 'research-preferences';

function subscribe(listener: () => void) {
  window.addEventListener(eventName, listener);
  window.addEventListener('storage', listener);
  window.addEventListener('focus', listener);
  return () => {
    window.removeEventListener(eventName, listener);
    window.removeEventListener('storage', listener);
    window.removeEventListener('focus', listener);
  };
}

function readShortcut(): SendShortcut {
  const value = readPreference('research-send-shortcut');
  return value === 'modifier' || value === 'enter' ? value : 'auto';
}

export function useSendShortcut() {
  return useSyncExternalStore(subscribe, readShortcut, () => 'auto' as const);
}

export function setSendShortcut(value: SendShortcut) {
  localStorage.setItem('research-send-shortcut', value);
  window.dispatchEvent(new Event(eventName));
}

export function useStartup() {
  return useSyncExternalStore(subscribe, () =>
    document.cookie.split('; ').includes(startupCookie + '=choose') ? 'choose' as const : 'resume' as const,
    () => 'resume' as const);
}

export function setStartup(value: Startup) {
  document.cookie = startupCookie + '=' + value + '; Path=/; Max-Age=31536000; SameSite=Lax';
  window.dispatchEvent(new Event(eventName));
}
