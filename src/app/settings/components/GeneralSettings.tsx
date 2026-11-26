'use client';

import './GeneralSettings.css';


import { useId, type CSSProperties } from 'react';
import { useLocale, useTranslations } from 'use-intl';
import { Minus, Plus, RotateCcw } from 'lucide-react';

import { useLocaleChange } from '@/app/i18n/LocaleProvider';
import { messages } from '@/shared/i18n/config.mjs';
import { ChoiceSelect } from '@/shared/ui/ChoiceSelect';
import { defaultAppearance } from '../appearance';
import { useSendShortcut, setSendShortcut, useStartup, setStartup } from './use-general-preferences';
import { useAppearance } from './use-appearance';

function SizeControl({ label, value, min, max, step, unit, defaultValue, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: 'px' | '%';
  defaultValue: number;
  onChange: (value: number) => void;
}) {
  const t = useTranslations();
  const id = useId();
  return <div className="settings-row">
    <label htmlFor={id}>{label}</label>
    <div className="settings-size-control">
      <button type="button" className="icon-button" aria-label={t('settings.decrease', { value0: label })} disabled={value <= min} onClick={() => onChange(value - step)}><Minus size={16} aria-hidden="true" /></button>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={`${value}${unit}`}
        style={{ '--range-fill': `${100 * (value - min) / (max - min)}%` } as CSSProperties} onChange={event => onChange(Number(event.target.value))} />
      <button type="button" className="icon-button" aria-label={t('settings.increase', { value0: label })} disabled={value >= max} onClick={() => onChange(value + step)}><Plus size={16} aria-hidden="true" /></button>
      <output htmlFor={id}>{value}{unit}</output>
      <button type="button" className="icon-button" aria-label={t('settings.reset', { value0: label })} title={t('settings.reset', { value0: label })} disabled={value === defaultValue} onClick={() => onChange(defaultValue)}><RotateCcw size={16} aria-hidden="true" /></button>
    </div>
  </div>;
}

export function GeneralSettings() {
  const t = useTranslations();
  const locale = useLocale();
  const changeLocale = useLocaleChange();
  const appearance = useAppearance();
  const shortcut = useSendShortcut();
  const startup = useStartup();
  return <section className="general-settings" aria-labelledby="general-settings-title">
    <h3 id="general-settings-title">{t('settings.general')}</h3>
    <div className="settings-row">
      <span>{t('settings.language')}</span>
      <ChoiceSelect label={t('settings.language')} value={locale}
        items={[{ id: 'zh-CN', name: t('settings.chinese') }, { id: 'en', name: t('settings.english') }]}
        onChange={value => changeLocale(value as keyof typeof messages)} />
    </div>
    <div className="settings-row">
      <span>{t('settings.startup')}</span>
      <ChoiceSelect label={t('settings.startup')} value={startup} onChange={setStartup}
        items={[{ id: 'resume', name: t('settings.resume') }, { id: 'choose', name: t('settings.chooseWorkspace') }]} />
    </div>
    <div className="settings-row">
      <span>{t('settings.sendShortcut')}</span>
      <ChoiceSelect label={t('settings.sendShortcut')} value={shortcut} onChange={setSendShortcut}
        items={[{ id: 'auto', name: t('settings.deviceDefault') }, { id: 'enter', name: 'Enter' }, { id: 'modifier', name: 'Ctrl / ⌘ + Enter' }]} />
    </div>
    <div className="settings-row">
      <span>{t('settings.readingFont')}</span>
      <ChoiceSelect label={t('settings.readingFont')} value={appearance.readingFont} onChange={appearance.setReadingFont}
        items={[{ id: 'sans', name: t('settings.sans') }, { id: 'serif', name: t('settings.serif') }]} />
    </div>
    <SizeControl label={t('settings.fontSize')} value={appearance.fontSize} min={12} max={22} step={1} unit="px" defaultValue={defaultAppearance.fontSize} onChange={appearance.setFontSize} />
    <SizeControl label={t('settings.interfaceScale')} value={appearance.interfaceScale} min={75} max={150} step={5} unit="%" defaultValue={defaultAppearance.interfaceScale} onChange={appearance.setInterfaceScale} />
  </section>;
}
