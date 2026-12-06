import { colorModes, palettes, palettesByMode, type ColorMode, type Palette, type PaletteRadii } from './palettes';

export type ThemeSettings = { palette: string; custom: boolean; css: string };
type AppearancePreferences = {
  mode: 'system' | ColorMode;
  readingFont: 'sans' | 'serif';
  fontSize: number;
  interfaceScale: number;
};

const paletteRadii = {
  sharp: ['3px', '4px', '6px', '8px', '8px'],
  editorial: ['5px', '6px', '9px', '12px', '14px'],
  soft: ['7px', '9px', '12px', '16px', '20px'],
} as const satisfies Record<PaletteRadii, readonly [string, string, string, string, string]>;

export function paletteTokens(palette: Palette) {
  const [item, control, surface, dialog, composer] = paletteRadii[palette.radii ?? 'soft'];
  return {
    '--radius-item': item,
    '--radius-control': control,
    '--radius-surface': surface,
    '--radius-dialog': dialog,
    '--radius-composer': composer,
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
].join('\n')}}`;

export const colorSchemeQuery = '(prefers-color-scheme: dark)';
export const themeStoragePrefix = { light: 'research-light', dark: 'research' };
const appearanceOptions = {
  defaults: { mode: 'system', readingFont: 'sans', fontSize: 14, interfaceScale: 100 } as AppearancePreferences,
  palettes: {
    light: palettesByMode.light.map(({ id, base }) => ({ id, base })),
    dark: palettesByMode.dark.map(({ id, base }) => ({ id, base })),
  },
  themeStoragePrefix,
};

// The page embeds these functions as text, without the variables in this file.
function readAppearance(options: typeof appearanceOptions, storage?: () => Pick<Storage, 'getItem'>, prefersDark = false) {
  const { defaults, palettes, themeStoragePrefix } = options;
  function getItem(key: string) {
    try { return storage?.().getItem(key); }
    catch { return undefined; }
  }
  const savedMode = getItem('research-theme');
  const mode = savedMode === 'light' || savedMode === 'dark' ? savedMode : defaults.mode;
  const resolvedMode: ColorMode = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;

  function boundedNumber(key: string, fallback: number, min: number, max: number) {
    const saved = getItem(key);
    const value = saved?.trim() ? Number(saved) : NaN;
    return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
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
  const font = getItem('research-reading-font');
  const readingFont = font === 'serif' || font === 'sans' ? font : defaults.readingFont;
  return {
    mode, resolvedMode, readingFont,
    fontSize: boundedNumber('research-font-size', defaults.fontSize, 12, 22),
    interfaceScale: boundedNumber('research-ui-scale', defaults.interfaceScale, 75, 150),
    light: theme('light'),
    dark: theme('dark'),
  };
}

export type Appearance = ReturnType<typeof readAppearance>;
export const defaultAppearance = readAppearance(appearanceOptions);

export function readBrowserAppearance() {
  return readAppearance(appearanceOptions, () => localStorage, matchMedia(colorSchemeQuery).matches);
}

export function applyAppearance(appearance: Appearance) {
  const root = document.documentElement;
  const theme = appearance[appearance.resolvedMode];
  root.dataset.readingFont = appearance.readingFont;
  root.dataset.theme = appearance.resolvedMode;
  root.dataset.palette = theme.palette;
  root.style.setProperty('--font-size', `${appearance.fontSize}px`);
  root.style.setProperty('--ui-scale', String(appearance.interfaceScale / 100));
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
  `${JSON.stringify(appearanceOptions)}, () => localStorage, matchMedia(${JSON.stringify(colorSchemeQuery)}).matches));`;
