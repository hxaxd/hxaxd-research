'use client';

import './SettingsDialog.css';


import { useTranslations } from 'use-intl';

import * as Dialog from '@radix-ui/react-dialog';
import { Bot, Cpu, Moon, Palette, Settings, SlidersHorizontal, Sun, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { useWorkbenchViewport } from '@/app/workspaces/WorkbenchViewport';
import { ModelSettings } from '@/app/models/components/ModelSettings';
import { notifyModelsChanged } from '@/app/models/components/model-events';
import { AppearanceSettings } from './AppearanceSettings';
import { AssistantSettings } from './AssistantSettings';
import { GeneralSettings } from './GeneralSettings';
import { settingsEvent, type SettingsTab } from './open-settings';
import { useAppearance, useAppearanceSync } from './use-appearance';

export function ThemeToggle() {
  const t = useTranslations();
  const appearance = useAppearance();
  const dark = appearance.resolvedMode === 'dark';
  return (
    <button
      className="icon-button theme-toggle"
      aria-label={dark ? t('settings.switchLight') : t('settings.switchDark')}
      title={dark ? t('settings.switchLight') : t('settings.switchDark')}
      aria-pressed={dark}
      onClick={() => appearance.setMode(dark ? 'light' : 'dark')}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function SettingsButton() {
  const t = useTranslations();
  return (
    <Dialog.Trigger asChild>
      <button
        className="icon-button"
        aria-label={t('settings.title')}
        title={t('settings.title')}
      >
        <Settings size={18} />
      </button>
    </Dialog.Trigger>
  );
}

export function SettingsDialog({ children }: { children: ReactNode }) {
  useAppearanceSync();
  const viewport = useWorkbenchViewport();
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<SettingsTab>('general');
  const returnFocus = useRef<HTMLElement | null>(null);

  const modelsChanged = useCallback(async () => {
    notifyModelsChanged();
  }, []);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ tab?: SettingsTab; returnFocus?: HTMLElement | null }>).detail;
      returnFocus.current = detail?.returnFocus ?? null;
      setTab(detail?.tab ?? 'general');
      setOpen(true);
    };
    window.addEventListener(settingsEvent, onOpen);
    return () => window.removeEventListener(settingsEvent, onOpen);
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={value => {
      if (value) { setTab('general'); returnFocus.current = null; }
      setOpen(value);
    }}>
      {children}
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content settings-dialog" data-compact={viewport?.compact} aria-describedby={undefined}
          onCloseAutoFocus={event => {
            const target = returnFocus.current;
            returnFocus.current = null;
            if (target?.isConnected && !target.matches(':disabled') && !target.closest('[inert]')) {
              event.preventDefault();
              target.focus({ preventScroll: true });
            }
          }}>
          <div className="dialog-heading">
            <Dialog.Title>{t('settings.title')}</Dialog.Title>
            <Dialog.Close className="icon-button" aria-label={t('settings.close')}>
              <X size={18} />
            </Dialog.Close>
          </div>
          <div className="settings-layout">
            <nav className="settings-nav" aria-label={t('settings.categories')}>
              <button
                type="button"
                className={tab === 'general' ? 'is-active' : undefined}
                aria-current={tab === 'general' ? 'page' : undefined}
                onClick={() => setTab('general')}
              >
                <SlidersHorizontal size={16} aria-hidden="true" />{t('settings.general')}
              </button>
              <button
                type="button"
                className={tab === 'appearance' ? 'is-active' : undefined}
                aria-current={tab === 'appearance' ? 'page' : undefined}
                onClick={() => setTab('appearance')}
              >
                <Palette size={16} aria-hidden="true" />{t('settings.appearance')}
              </button>
              <button
                type="button"
                className={tab === 'models' ? 'is-active' : undefined}
                aria-current={tab === 'models' ? 'page' : undefined}
                onClick={() => setTab('models')}
              >
                <Cpu size={16} aria-hidden="true" />{t('models.model')}
              </button>
              <button
                type="button"
                className={tab === 'assistant' ? 'is-active' : undefined}
                aria-current={tab === 'assistant' ? 'page' : undefined}
                onClick={() => setTab('assistant')}
              >
                <Bot size={16} aria-hidden="true" />{t('settings.assistant')}
              </button>
            </nav>
            <div className="settings-body">
              <div className="settings-page" hidden={tab !== 'general'}>
                <GeneralSettings />
              </div>
              <div className="settings-page" hidden={tab !== 'appearance'}>
                <AppearanceSettings />
              </div>
              <div className="settings-page" hidden={tab !== 'models'}>
                <ModelSettings onModelsChanged={modelsChanged} />
              </div>
              <div className="settings-page" hidden={tab !== 'assistant'}>
                <AssistantSettings />
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
