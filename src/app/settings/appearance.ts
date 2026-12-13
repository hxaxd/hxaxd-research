import { readPreference } from './browser-preferences';
import { colorModes, palettes, palettesByMode, type ColorMode, type Palette, type PaletteRadii } from './palettes';

export type ThemeSettings = { palette: string; custom: boolean; css: string };
export const sizeOptions = {
  'font-size': { min: 12, max: 22, step: 1, defaultValue: 14 },
  'ui-scale': { min: 75, max: 150, step: 5, defaultValue: 100 },
  'reading-scale': { min: 80, max: 180, step: 5, defaultValue: 100 },
  'chat-scale': { min: 80, max: 160, step: 5, defaultValue: 100 },
  'code-scale': { min: 80, max: 160, step: 5, defaultValue: 100 },
  'reading-leading': { min: 130, max: 240, step: 5, defaultValue: 180 },
  'chat-leading': { min: 130, max: 220, step: 5, defaultValue: 170 },
};

const fontChoices = ['sans', 'serif', 'kai', 'rounded', 'mono', 'custom'] as const;
export const styleOptions = {
  'ui-font': fontChoices,
  'reading-font': fontChoices,
  'chat-font': ['reading', ...fontChoices],
  'code-font': ['mono', 'custom'],
  'reading-width': ['standard', 'narrow', 'wide', 'full'],
  'tab-size': ['2', '4', '8'],
  'corners': ['theme', 'sharp', 'editorial', 'soft'],
  'spacing': ['standard', 'compact', 'relaxed'],
} as const;

export type FontArea = 'ui' | 'reading' | 'chat' | 'code';

const paletteRadii = {
  sharp: ['3px', '4px', '6px', '8px', '8px'],
  editorial: ['5px', '6px', '9px', '12px', '14px'],
  soft: ['7px', '9px', '12px', '16px', '20px'],
} as const satisfies Record<PaletteRadii, readonly [string, string, string, string, string]>;

function radiusTokens(shape: PaletteRadii) {
  const [item, control, surface, dialog, composer] = paletteRadii[shape];
  return {
    '--radius-item': item,
    '--radius-control': control,
    '--radius-surface': surface,
    '--radius-dialog': dialog,
    '--radius-composer': composer,
  };
}

export function paletteTokens(palette: Palette) {
  return {
    ...radiusTokens(palette.radii ?? 'soft'),
    '--ink': palette.text,
    '--muted': palette.muted,
    '--line': palette.line,
    '--paper': palette.panel,
    '--ground': palette.canvas,
    '--sidebar': palette.base,
    '--nav-ink': palette.navText,
    '--nav-accent': palette.navAccent,
    '--nav-muted': 'color-mix(in srgb, var(--nav-ink) 92%, var(--sidebar))',
    '--nav-line': 'color-mix(in srgb, var(--nav-ink) 10%, var(--sidebar))',
    '--nav-hover': 'color-mix(in srgb, var(--nav-ink) 5%, var(--sidebar))',
    '--nav-selected': 'color-mix(in srgb, var(--nav-accent) 12%, var(--sidebar))',
    '--reader': palette.canvas,
    '--shell': palette.base,
    '--conversation-surface': 'color-mix(in srgb, var(--paper) 45%, var(--sidebar))',
    '--accent': palette.accent,
    '--accent-hover': `color-mix(in srgb, ${palette.accent} 86%, ${palette.mode === 'dark' ? 'white' : 'black'})`,
    '--soft': 'color-mix(in srgb, var(--accent) 10%, var(--paper))',
    '--hover': palette.surface,
    '--field': 'color-mix(in srgb, var(--ground) 55%, var(--paper))',
    '--selection': `color-mix(in srgb, ${palette.accent} 26%, ${palette.panel})`,
    '--strong-line': palette.strong,
    '--user-message': palette.mode === 'dark'
      ? 'color-mix(in srgb, var(--accent) 11%, var(--paper))'
      : 'color-mix(in srgb, var(--accent) 7%, var(--paper))',
    '--raised': palette.mode === 'dark'
      ? 'color-mix(in srgb, var(--paper) 92%, var(--ink))'
      : 'color-mix(in srgb, var(--paper) 97%, var(--ink))',
    '--composer': palette.mode === 'dark' ? 'var(--raised)' : palette.panel,
    '--overlay': palette.mode === 'dark' ? '#0506088c' : '#11182738',
    '--danger': palette.danger,
    '--danger-soft': palette.dangerSurface,
    '--danger-line': `color-mix(in srgb, ${palette.danger} 35%, ${palette.panel})`,
    '--on-accent': palette.mode === 'dark' ? palette.base : '#ffffff',
    '--header-ink': 'var(--ink)',
    '--header-muted': 'var(--muted)',
    '--shadow':
      palette.mode === 'dark' ? '0 8px 28px #0000004d' : '0 4px 16px #0f172a0f',
    '--floating-shadow':
      palette.mode === 'dark'
        ? '0 2px 6px #00000059, 0 12px 32px #00000073'
        : '0 2px 6px #0f172a0f, 0 12px 32px #0f172a1a',
  };
}

function paletteRule(selector: string, palette: Palette) {
  const tokens = Object.entries(paletteTokens(palette)).map(([key, value]) => `${key}:${value}`).join(';');
  return `${selector}{color-scheme:${palette.mode};${tokens}}`;
}

export const paletteStyles = `@layer research-theme {${[
  paletteRule(':root', palettesByMode.light[0]),
  ...colorModes.map(mode => paletteRule(`:root[data-theme='${mode}']`, palettesByMode[mode][0])),
  ...palettes.map(palette => paletteRule(`:root[data-theme='${palette.mode}'][data-palette='${palette.id}']`, palette)),
  ...Object.keys(paletteRadii).map(name => {
    const tokens = Object.entries(radiusTokens(name as PaletteRadii)).map(([key, value]) => `${key}:${value}`);
    return `:root[data-theme][data-corners='${name}']{${tokens.join(';')}}`;
  }),
].join('\n')}}`;

export const colorSchemeQuery = '(prefers-color-scheme: dark)';
export const motionQuery = '(prefers-reduced-motion: reduce)';
export const themeStoragePrefix = { light: 'research-light', dark: 'research' };
const appearanceOptions = {
  sizeOptions, styleOptions,
  palettes: {
    light: palettesByMode.light.map(({ id, base }) => ({ id, base })),
    dark: palettesByMode.dark.map(({ id, base }) => ({ id, base })),
  },
  themeStoragePrefix,
};

// The page embeds these functions as text, without the variables in this file.
function readAppearance(options: typeof appearanceOptions, getItem: (key: string) => string | null = () => null,
  prefersDark = false, prefersReducedMotion = false) {
  const { sizeOptions, styleOptions, palettes, themeStoragePrefix } = options;
  const savedMode = getItem('research-theme');
  const mode: 'system' | ColorMode = savedMode === 'light' || savedMode === 'dark' ? savedMode : 'system';
  const resolvedMode: ColorMode = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;

  function size(key: keyof typeof sizeOptions) {
    const { min, max, defaultValue } = sizeOptions[key];
    const saved = getItem('research-' + key);
    const value = saved?.trim() ? Number(saved) : NaN;
    return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : defaultValue;
  }
  function choice<K extends keyof typeof styleOptions>(key: K): typeof styleOptions[K][number] {
    const saved = getItem('research-' + key);
    return styleOptions[key].find(option => option === saved) ?? styleOptions[key][0];
  }
  function font(area: FontArea) {
    return { family: choice(`${area}-font`), name: getItem(`research-${area}-font-name`) ?? '' };
  }
  function theme(mode: ColorMode): ThemeSettings & { base: string } {
    const prefix = themeStoragePrefix[mode];
    const saved = getItem(`${prefix}-palette`);
    const { id, base } = palettes[mode].find(palette => palette.id === saved) ?? palettes[mode][0];
    return {
      palette: id, base,
      custom: getItem(`${prefix}-custom-active`) === 'true',
      css: getItem(`${prefix}-custom-css`) ?? '',
    };
  }
  const reduceMotion = getItem('research-reduce-motion') === 'true';
  return {
    mode, resolvedMode,
    fonts: { ui: font('ui'), reading: font('reading'), chat: font('chat'), code: font('code') },
    sizes: Object.fromEntries(Object.keys(sizeOptions).map(key => [key, size(key as keyof typeof sizeOptions)])),
    readingWidth: choice('reading-width'),
    tabSize: choice('tab-size'),
    corners: choice('corners'),
    spacing: choice('spacing'),
    reduceMotion, motionReduced: reduceMotion || prefersReducedMotion,
    wrapCode: getItem('research-wrap-code') === 'true',
    light: theme('light'),
    dark: theme('dark'),
  };
}

export type Appearance = ReturnType<typeof readAppearance>;
export const defaultAppearance = readAppearance(appearanceOptions);

export function readBrowserAppearance() {
  return readAppearance(appearanceOptions, readPreference, matchMedia(colorSchemeQuery).matches, matchMedia(motionQuery).matches);
}

export function applyAppearance(appearance: Appearance) {
  const root = document.documentElement;
  const theme = appearance[appearance.resolvedMode];
  root.dataset.corners = appearance.corners;
  root.dataset.spacing = appearance.spacing;
  root.dataset.readingWidth = appearance.readingWidth;
  root.toggleAttribute('data-reduce-motion', appearance.motionReduced);
  root.toggleAttribute('data-wrap-code', appearance.wrapCode);
  root.dataset.theme = appearance.resolvedMode;
  root.dataset.palette = theme.palette;
  for (const [area, { family, name }] of Object.entries(appearance.fonts)) {
    const fallback = area === 'code' ? 'mono' : 'sans';
    const font = family === 'custom'
      ? (name.trim() ? `"${CSS.escape(name.trim())}", var(--family-${fallback})` : '')
      : family === 'reading' ? 'var(--font-reading)' : `var(--family-${family})`;
    root.style.setProperty(`--${area}-family`, font);
  }
  for (const [key, value] of Object.entries(appearance.sizes)) {
    root.style.setProperty('--' + key, key === 'font-size' ? value + 'px' : String(value / 100));
  }
  root.style.setProperty('--tab-size', appearance.tabSize);
  let style = document.getElementById('research-custom-css');
  if (!style) {
    style = document.createElement('style');
    style.id = 'research-custom-css';
    document.head.appendChild(style);
  }
  style.textContent = theme.custom ? theme.css : '';
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = theme.base;
}

export const appearanceScript = `(${applyAppearance.toString()})((${readAppearance.toString()})(` +
  `${JSON.stringify(appearanceOptions)}, (${readPreference.toString()}), matchMedia(${JSON.stringify(colorSchemeQuery)}).matches,` +
  `matchMedia(${JSON.stringify(motionQuery)}).matches));`;
