'use client';

import './AppearanceSettings.css';

import { useTranslations } from 'use-intl';

import {
  Braces,
  Download,
  Monitor,
  Moon,
  Sun,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';

import { ChoiceSelect } from '@/shared/ui/ChoiceSelect';
import { paletteTokens, styleOptions, type ThemeSettings } from '../appearance';
import { colorModes, paletteGroups, palettesByMode, type ColorMode, type Palette } from '../palettes';
import { ThemeSwatch } from './ThemeSwatch';
import { useAppearance } from './use-appearance';

function CssEditor({
  mode,
  theme,
  onChange,
}: {
  mode: ColorMode;
  theme: ThemeSettings;
  onChange: (changes: Partial<ThemeSettings>) => void;
}) {
  const t = useTranslations();
  const [draft, setDraft] = useState(theme.css);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const label = mode === 'light' ? t('settings.lightCss') : t('settings.darkCss');

  function exportCss() {
    const palette = palettesByMode[mode].find(palette => palette.id === theme.palette) ?? palettesByMode[mode][0];
    const tokens = Object.entries(paletteTokens(palette))
      .map(([key, value]) => `  ${key}: ${value};`)
      .join('\n');
    const content = `:root {\n  color-scheme: ${mode};\n${tokens}\n}\n\n${theme.css}`;
    const url = URL.createObjectURL(new Blob([content], { type: 'text/css' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `research-${mode}-${theme.palette}.css`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="css-settings">
      <label className="field-label" htmlFor={`theme-css-${mode}`}>
        {label}
      </label>
      <textarea
        id={`theme-css-${mode}`}
        className="css-editor"
        spellCheck={false}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          setError('');
        }}
        placeholder={
          ':root {\n  --accent: #a5b4fc;\n}\n\n.workbench { border-radius: 18px; }'
        }
      />
      <input
        ref={input}
        className="visually-hidden"
        type="file"
        accept=".css,text/css"
        aria-label={t('settings.importCss', {value0: label})}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (file) {
            try {
              setDraft(await file.text());
              setError('');
            } catch (error) {
              setError(t('errors.readDetail', {value0: (error as Error).message}));
            }
          }
          event.target.value = '';
        }}
      />
      <div className="css-actions">
        <button
          type="button"
          className="button primary"
          onClick={() => {
            onChange({ css: draft });
            setError('');
          }}
        >
          {t('settings.applyCss')}
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            setDraft('');
            onChange({ css: '' });
            setError('');
          }}
        >
          {t('settings.clearCss')}
        </button>
        <span className="header-spacer" />
        <button
          type="button"
          className="button secondary"
          onClick={() => input.current!.click()}
        >
          <Upload size={14} aria-hidden="true" />
          {t('common.import')}
        </button>
        <button type="button" className="button secondary" onClick={exportCss}>
          <Download size={14} aria-hidden="true" />
          {t('settings.exportTheme')}
        </button>
      </div>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function PaletteOption({
  palette,
  selected,
  onSelect,
}: {
  palette: Palette;
  selected: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations();
  return (
    <label className="palette-option">
      <input
        type="radio"
        name={`${palette.mode}-palette`}
        value={palette.id}
        checked={selected}
        onChange={onSelect}
      />
      <span className="palette-chip">
        <ThemeSwatch palette={palette} />
        <span className="palette-name">{t(`themes.${palette.id}`)}</span>
      </span>
    </label>
  );
}

function ThemeOptions({
  mode,
  theme,
  onChange,
}: {
  mode: ColorMode;
  theme: ThemeSettings;
  onChange: (changes: Partial<ThemeSettings>) => void;
}) {
  const t = useTranslations();
  return (
    <fieldset className="appearance-section theme-options">
      <legend>{mode === 'light' ? t('settings.lightMode') : t('settings.darkMode')}</legend>
      {paletteGroups.map(group => (
        <div key={group} className="palette-group" role="group" aria-labelledby={`${mode}-${group}-themes`}>
          <h3 id={`${mode}-${group}-themes`} className="palette-group-title">{t(`settings.${group}Themes`)}</h3>
          <div className="palette-options">
            {palettesByMode[mode].filter(palette => palette.group === group).map(palette => (
              <PaletteOption
                key={palette.id}
                palette={palette}
                selected={theme.palette === palette.id}
                onSelect={() => onChange({ palette: palette.id })}
              />
            ))}
          </div>
        </div>
      ))}
      <label className="switch-control custom-css-toggle">
        <input type="checkbox" role="switch" checked={theme.custom}
          onChange={(event) => onChange({ custom: event.target.checked })} />
        <span className="switch-track" aria-hidden="true" />
        <Braces size={14} aria-hidden="true" />
        {t('settings.customCss')}
      </label>
      {theme.custom && (
        <CssEditor mode={mode} theme={theme} onChange={onChange} />
      )}
    </fieldset>
  );
}

export function AppearanceSettings() {
  const t = useTranslations();
  const appearance = useAppearance();
  return (
    <>
      <fieldset className="appearance-section">
        <legend>{t('settings.displayMode')}</legend>
        <div className="appearance-modes">
          {(
            [
              { id: 'system', name: t('settings.system'), icon: Monitor },
              { id: 'light', name: t('settings.light'), icon: Sun },
              { id: 'dark', name: t('settings.dark'), icon: Moon },
            ] as const
          ).map((mode) => (
            <label key={mode.id}>
              <input
                type="radio"
                name="appearance-mode"
                value={mode.id}
                checked={appearance.mode === mode.id}
                onChange={() => appearance.setMode(mode.id)}
              />
              <span>
                <mode.icon size={15} />
                {mode.name}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="appearance-layout">
        {(['spacing', 'corners'] as const).map(key => (
          <div className="settings-row" key={key}>
            <span>{t(`settings.${key}`)}</span>
            <ChoiceSelect label={t(`settings.${key}`)} value={appearance[key]}
              items={styleOptions[key].map(id => ({ id, name: t(`settings.${id}`) }))}
              onChange={value => appearance.setPreference(key, value)} />
          </div>
        ))}
        <label className="settings-row switch-control">
          {t('settings.reduceMotion')}
          <input type="checkbox" role="switch" checked={appearance.reduceMotion}
            onChange={event => appearance.setPreference('reduce-motion', event.target.checked)} />
          <span className="switch-track" aria-hidden="true" />
        </label>
      </div>
      {colorModes.map((mode) => (
        <ThemeOptions
          key={mode}
          mode={mode}
          theme={appearance[mode]}
          onChange={(changes) => appearance.setTheme(mode, changes)}
        />
      ))}
    </>
  );
}
