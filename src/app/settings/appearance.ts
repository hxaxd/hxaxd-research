export type ColorMode = 'light' | 'dark';
export type ThemeSettings = { palette: string; custom: boolean; css: string };
type AppearancePreferences = {
  mode: 'system' | ColorMode;
  readingFont: 'sans' | 'serif';
  fontSize: number;
  interfaceScale: number;
};

type Palette = {
  id: string; mode: ColorMode; name: string;
  base: string; navText: string; navAccent: string;
  panel: string; canvas: string; surface: string; text: string; muted: string;
  line: string; strong: string; accent: string; danger: string; dangerSurface: string;
};

// The first palette for each mode is its default.
export const palettes: Palette[] = [
  { id: 'paper', mode: 'light', name: 'settings.paper',
    base: '#f3f4f6', navText: '#18181b', navAccent: '#1e48b8',
    panel: '#ffffff', canvas: '#eaedf1', surface: '#e5e7eb', text: '#111827', muted: '#4b5563',
    line: '#e5e7eb', strong: '#9ca3af', accent: '#2557d6', danger: '#b91c1c', dangerSurface: '#fef2f2' },
  { id: 'celadon', mode: 'light', name: 'settings.celadon',
    base: '#eef4f2', navText: '#162726', navAccent: '#15534d',
    panel: '#fcfefd', canvas: '#e3ece9', surface: '#dfe9e6', text: '#162726', muted: '#445d5b',
    line: '#d8e4e0', strong: '#8aa6a0', accent: '#1b635b', danger: '#b42336', dangerSurface: '#fdf2f3' },
  { id: 'parchment', mode: 'light', name: 'settings.parchment',
    base: '#f3efe8', navText: '#1f1c18', navAccent: '#833f1f',
    panel: '#fdfbf7', canvas: '#e9e3d9', surface: '#e6dfd4', text: '#1f1c18', muted: '#5b5349',
    line: '#e4ddd2', strong: '#a69b8d', accent: '#9a4b26', danger: '#b42d25', dangerSurface: '#fdf2ef' },
  { id: 'graphite', mode: 'dark', name: 'settings.graphite',
    base: '#121316', navText: '#e6e8ee', navAccent: '#82aeff',
    panel: '#191b1f', canvas: '#0d0e11', surface: '#24272e', text: '#eceef2', muted: '#9ca3af',
    line: '#272a32', strong: '#525866', accent: '#7aa7ff', danger: '#ff8b94', dangerSurface: '#361f24' },
  { id: 'ink', mode: 'dark', name: 'settings.ink',
    base: '#16202a', navText: '#e6f0f7', navAccent: '#7dd3fc',
    panel: '#1d2a36', canvas: '#101820', surface: '#283847', text: '#eaf2f8', muted: '#9cb3c5',
    line: '#2a3b4c', strong: '#526f87', accent: '#7dd3fc', danger: '#fca5a5', dangerSurface: '#35222c' },
  { id: 'lamplight', mode: 'dark', name: 'settings.lamplight',
    base: '#171513', navText: '#eee8e1', navAccent: '#e8b47b',
    panel: '#201d1a', canvas: '#110f0e', surface: '#2c2723', text: '#f0ebe4', muted: '#b2a699',
    line: '#312b26', strong: '#665b51', accent: '#e8b47b', danger: '#ff948a', dangerSurface: '#38201e' },
];

const modes = ['light', 'dark'] as const;
const palettesByMode = {
  light: palettes.filter(palette => palette.mode === 'light'),
  dark: palettes.filter(palette => palette.mode === 'dark'),
};

export function paletteTokens(palette: Palette) {
  return {
    '--ink': palette.text,
    '--muted': palette.muted,
    '--line': palette.line,
    '--paper': palette.panel,
    '--ground': palette.canvas,
    '--sidebar': palette.base,
    '--nav-ink': palette.navText,
    '--nav-accent': palette.navAccent,
    '--nav-muted': 'color-mix(in srgb, var(--nav-ink) 78%, var(--sidebar))',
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
  ...modes.map(mode => paletteRule(`:root[data-theme='${mode}']`, palettesByMode[mode][0])),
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
