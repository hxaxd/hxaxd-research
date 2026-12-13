'use client';

import { useEffect, useSyncExternalStore } from 'react';

import {
  applyAppearance,
  colorSchemeQuery,
  motionQuery,
  defaultAppearance,
  readBrowserAppearance,
  themeStoragePrefix,
  type FontArea,
  type sizeOptions,
  type styleOptions,
  type Appearance,
  type ThemeSettings,
} from '../appearance';
import type { ColorMode } from '../palettes';

function subscribe(listener: () => void) {
  const media = matchMedia(colorSchemeQuery);
  const motion = matchMedia(motionQuery);
  window.addEventListener('research-appearance', listener);
  window.addEventListener('storage', listener);
  media.addEventListener('change', listener);
  motion.addEventListener('change', listener);
  return () => {
    window.removeEventListener('research-appearance', listener);
    window.removeEventListener('storage', listener);
    media.removeEventListener('change', listener);
    motion.removeEventListener('change', listener);
  };
}

export function useAppearanceSync() {
  useEffect(() => subscribe(() => applyAppearance(readBrowserAppearance())), []);
}

function subscribeToAppliedMode(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

// Document viewers follow the rendered theme, including unsaved palette previews.
export function useAppliedColorMode(): ColorMode {
  return useSyncExternalStore(subscribeToAppliedMode,
    () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
    () => defaultAppearance.resolvedMode);
}

function snapshot() {
  return JSON.stringify(readBrowserAppearance());
}

const initialSnapshot = JSON.stringify(defaultAppearance);

export function useAppearance() {
  const saved = useSyncExternalStore(
    subscribe,
    snapshot,
    () => initialSnapshot,
  );
  const appearance = JSON.parse(saved) as Appearance;
  function notify() {
    window.dispatchEvent(new Event('research-appearance'));
  }
  function setMode(mode: typeof appearance.mode) {
    localStorage.setItem('research-theme', mode);
    notify();
  }
  function setTheme(mode: ColorMode, changes: Partial<ThemeSettings>) {
    const prefix = themeStoragePrefix[mode];
    if (changes.palette !== undefined)
      localStorage.setItem(`${prefix}-palette`, changes.palette);
    if (changes.custom !== undefined)
      localStorage.setItem(`${prefix}-custom-active`, String(changes.custom));
    if (changes.css !== undefined)
      localStorage.setItem(`${prefix}-custom-css`, changes.css);
    notify();
  }
  function setPreference<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    localStorage.setItem('research-' + key, String(value));
    notify();
  }
  function resetTypography() {
    for (const area of Object.keys(appearance.fonts)) {
      localStorage.removeItem(`research-${area}-font`);
      localStorage.removeItem(`research-${area}-font-name`);
    }
    for (const key of [...Object.keys(appearance.sizes), 'reading-width', 'tab-size', 'wrap-code']) {
      if (key !== 'ui-scale') localStorage.removeItem('research-' + key);
    }
    notify();
  }
  return { ...appearance, setMode, setTheme, setPreference, resetTypography };
}

type Preferences = { [K in keyof typeof styleOptions]: typeof styleOptions[K][number] }
  & Record<keyof typeof sizeOptions, number>
  & Record<`${FontArea}-font-name`, string>
  & Record<'wrap-code' | 'reduce-motion', boolean>;
