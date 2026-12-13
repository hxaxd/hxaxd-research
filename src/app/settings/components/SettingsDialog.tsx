'use client';

import './SettingsDialog.css';


import { useTranslations } from 'use-intl';

import * as Dialog from '@radix-ui/react-dialog';
import { BookOpen, Bot, Cpu, Moon, Palette, Settings, SlidersHorizontal, Sun, Type, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { useWorkbenchViewport } from '@/app/workspaces/WorkbenchViewport';
import { ModelSettings } from '@/app/models/components/ModelSettings';
import { notifyModelsChanged } from '@/app/models/components/model-events';
import { AppearanceSettings } from './AppearanceSettings';
import { AssistantSettings } from './AssistantSettings';
import { FontSettings } from './FontSettings';
import { GeneralSettings } from './GeneralSettings';
import { SkillsSettings } from './SkillsSettings';
import { settingsEvent, type SettingsTab } from './open-settings';
import { useAppearance, useAppearanceSync } from './use-appearance';

export function ThemeToggle() {
  const t = useTranslations();
  const appearance = useAppearance();
  const dark = appearance.resolvedMode === 'dark';
  return (
    <button
      type="button"
      className="icon-button theme-toggle"
      aria-label={dark ? t('settings.switchLight') : t('settings.switchDark')}
      title={dark ? t('settings.switchLight') : t('settings.switchDark')}
      aria-pressed={dark}
      onClick={() => appearance.setMode(dark ? 'light' : 'dark')}
    >
      {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}

export function SettingsButton() {
  const t = useTranslations();
  return (
    <Dialog.Trigger asChild>
      <button
        type="button"
        className="icon-button"
        aria-label={t('settings.title')}
        title={t('settings.title')}
      >
        <Settings size={18} aria-hidden="true" />
      </button>
    </Dialog.Trigger>
  );
}

export function SettingsDialog({ children }: { children: ReactNode }) {
  useAppearanceSync();
  const viewport = useWorkbenchViewport();
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [{ tab, visited }, setPage] = useState<{ tab: SettingsTab; visited: ReadonlySet<SettingsTab> }>(
    () => ({ tab: 'general', visited: new Set(['general']) }),
  );
  const sections = [
    { id: 'general', icon: SlidersHorizontal, label: t('settings.general') },
    { id: 'fonts', icon: Type, label: t('settings.fonts') },
    { id: 'appearance', icon: Palette, label: t('settings.appearance') },
    { id: 'models', icon: Cpu, label: t('models.model') },
    { id: 'skills', icon: BookOpen, label: t('settings.skills') },
    { id: 'assistant', icon: Bot, label: t('settings.assistant') },
  ] as const;
  function selectTab(tab: SettingsTab) {
    setPage(current => ({ tab, visited: current.visited.has(tab) ? current.visited : new Set([...current.visited, tab]) }));
  }
  const returnFocus = useRef<HTMLElement | null>(null);

  const modelsChanged = useCallback(async () => {
    notifyModelsChanged();
  }, []);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ tab?: SettingsTab; returnFocus?: HTMLElement | null }>).detail;
      returnFocus.current = detail?.returnFocus ?? null;
      const tab = detail?.tab ?? 'general';
      setPage({ tab, visited: new Set([tab]) });
      setOpen(true);
    };
    window.addEventListener(settingsEvent, onOpen);
    return () => window.removeEventListener(settingsEvent, onOpen);
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={value => {
      if (value) { setPage({ tab: 'general', visited: new Set(['general']) }); returnFocus.current = null; }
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
            <select className="settings-section-select" aria-label={t('settings.categories')} value={tab}
              onChange={event => selectTab(event.target.value as SettingsTab)}>
              {sections.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
            <Dialog.Close className="icon-button" aria-label={t('settings.close')}>
              <X size={18} aria-hidden="true" />
            </Dialog.Close>
          </div>
          <div className="settings-layout">
            <nav className="settings-nav" aria-label={t('settings.categories')}>
              {sections.map(({ id, icon: Icon, label }) => (
                <button key={id} type="button" className={tab === id ? 'is-active' : undefined}
                  aria-current={tab === id ? 'page' : undefined} onClick={() => selectTab(id)}>
                  <Icon size={16} aria-hidden="true" />{label}
                </button>
              ))}
            </nav>
            <div className="settings-body">
              {visited.has('general') && <div className="settings-page" hidden={tab !== 'general'}>
                <GeneralSettings />
              </div>}
              {visited.has('fonts') && <div className="settings-page" hidden={tab !== 'fonts'}>
                <FontSettings />
              </div>}
              {visited.has('appearance') && <div className="settings-page" hidden={tab !== 'appearance'}>
                <AppearanceSettings />
              </div>}
              {visited.has('models') && <div className="settings-page" hidden={tab !== 'models'}>
                <ModelSettings onModelsChanged={modelsChanged} />
              </div>}
              {visited.has('skills') && <div className="settings-page" hidden={tab !== 'skills'}>
                <SkillsSettings />
              </div>}
              {visited.has('assistant') && <div className="settings-page" hidden={tab !== 'assistant'}>
                <AssistantSettings />
              </div>}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
