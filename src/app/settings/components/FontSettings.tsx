'use client';

import './FontSettings.css';

import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { RotateCcw } from 'lucide-react';

import { ChoiceSelect } from '@/shared/ui/ChoiceSelect';
import { styleOptions, type FontArea } from '../appearance';
import { SizeControl } from './GeneralSettings';
import { useAppearance } from './use-appearance';

const areas = ['ui', 'reading', 'chat', 'code'] as const;

function LocalFont({ name, onChange }: { name: string; onChange: (name: string) => void }) {
  const t = useTranslations();
  const browser = window as Window & { queryLocalFonts?: () => Promise<{ family: string }[]> };
  const [families, setFamilies] = useState<string[]>();
  const [denied, setDenied] = useState(false);

  async function listFonts() {
    try {
      const fonts = await browser.queryLocalFonts!();
      const names = [...new Set(fonts.map(font => font.family))].sort((a, b) => a.localeCompare(b));
      if (names.length) setFamilies(names);
      else setDenied(true);
    } catch {
      setDenied(true);
    }
  }

  return <div className="local-font">
    {families ? <>
      <select aria-label={t('settings.localFont')} value={name} onChange={event => onChange(event.target.value)}>
        {!families.includes(name) && <option value={name}>{name || t('common.select')}</option>}
        {families.map(font => <option key={font} value={font}>{font}</option>)}
      </select>
      <button type="button" className="button secondary" onClick={() => setFamilies(undefined)}>
        {t('settings.enterFont')}
      </button>
    </> : <>
      <input type="text" spellCheck={false} autoComplete="off"
        aria-label={t('settings.localFont')} placeholder={t('settings.localFont')}
        value={name} onChange={event => onChange(event.target.value)} />
      {browser.queryLocalFonts && <button type="button" className="button secondary" onClick={listFonts}>
        {t('settings.listFonts')}
      </button>}
      {denied && <span role="status" className="muted">{t('settings.fontListUnavailable')}</span>}
    </>}
  </div>;
}

export function FontSettings() {
  const t = useTranslations();
  const appearance = useAppearance();
  const { setPreference } = appearance;
  const [area, setArea] = useState<FontArea>('ui');
  const { family, name } = appearance.fonts[area];
  const label = t(`settings.${area}Font`);
  return (
    <section className="font-settings" aria-labelledby="fonts-title">
      <div className="font-heading">
        <h3 id="fonts-title">{t('settings.fonts')}</h3>
        <button type="button" className="button secondary" onClick={appearance.resetTypography}>
          <RotateCcw size={14} aria-hidden="true" />
          {t('settings.resetFonts')}
        </button>
      </div>
      <div className="appearance-modes font-areas" role="group" aria-label={t('settings.fonts')}>
        {areas.map(id => (
          <label key={id}>
            <input type="radio" name="font-area" value={id} checked={area === id} onChange={() => setArea(id)} />
            <span>{t(`settings.fontArea.${id}`)}</span>
          </label>
        ))}
      </div>
      <div className="font-preview" data-area={area}>
        {area === 'code' ? 'const mean = sum / count;' : t('settings.fontSample')}
      </div>
      <div className="settings-row">
        <span>{label}</span>
        <ChoiceSelect label={label} value={family}
          items={styleOptions[`${area}-font`].map(id => ({ id, name: t(`settings.${id}`) }))}
          onChange={value => setPreference(`${area}-font`, value)} />
        {family === 'custom' && (
          <LocalFont name={name} onChange={value => setPreference(`${area}-font-name`, value)} />
        )}
      </div>
      {area === 'ui'
        ? <SizeControl name="font-size" label={t('settings.fontSize')} appearance={appearance} />
        : <SizeControl name={`${area}-scale`} label={t('settings.textScale')} appearance={appearance} />}
      {(area === 'reading' || area === 'chat') &&
        <SizeControl name={`${area}-leading`} label={t('settings.leading')} appearance={appearance} />}
      {area === 'reading' && (
        <div className="settings-row">
          <span>{t('settings.readingWidth')}</span>
          <ChoiceSelect label={t('settings.readingWidth')} value={appearance.readingWidth}
            items={styleOptions['reading-width'].map(id => ({ id, name: t(`settings.${id}`) }))}
            onChange={value => setPreference('reading-width', value)} />
        </div>
      )}
      {area === 'code' && <>
        <div className="settings-row">
          <span>{t('settings.tabSize')}</span>
          <ChoiceSelect label={t('settings.tabSize')} value={appearance.tabSize}
            items={styleOptions['tab-size'].map(id => ({ id, name: id }))}
            onChange={value => setPreference('tab-size', value)} />
        </div>
        <label className="settings-row switch-control">
          {t('settings.wrapCode')}
          <input type="checkbox" role="switch" checked={appearance.wrapCode}
            onChange={event => setPreference('wrap-code', event.target.checked)} />
          <span className="switch-track" aria-hidden="true" />
        </label>
      </>}
    </section>
  );
}
