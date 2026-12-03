'use client';

import { useEffect, useSyncExternalStore } from 'react';

import {
  applyAppearance,
  colorSchemeQuery,
  defaultAppearance,
  readBrowserAppearance,
  themeStoragePrefix,
  type Appearance,
  type ThemeSettings,
} from '../appearance';
import type { ColorMode } from '../palettes';

function subscribe(listener: () => void) {
  const media = matchMedia(colorSchemeQuery);
  window.addEventListener('research-appearance', listener);
  window.addEventListener('storage', listener);
  media.addEventListener('change', listener);
  return () => {
    window.removeEventListener('research-appearance', listener);
    window.removeEventListener('storage', listener);
    media.removeEventListener('change', listener);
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
  function setReadingFont(value: typeof appearance.readingFont) {
    localStorage.setItem('research-reading-font', value);
    notify();
  }
  function setFontSize(value: number) {
    localStorage.setItem('research-font-size', String(value));
    notify();
  }
  function setInterfaceScale(value: number) {
    localStorage.setItem('research-ui-scale', String(value));
    notify();
  }
  return { ...appearance, setReadingFont, setMode, setTheme, setFontSize, setInterfaceScale };
}
