'use client';

export type SettingsTab = 'general' | 'fonts' | 'appearance' | 'models' | 'skills' | 'assistant';

export const settingsEvent = 'research-open-settings';

export function openSettings(tab: SettingsTab = 'general', returnFocus: HTMLElement | null = null) {
  window.dispatchEvent(
    new CustomEvent(settingsEvent, { detail: { tab, returnFocus } }),
  );
}
