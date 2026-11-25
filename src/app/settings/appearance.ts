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
    base: '#e9eaf2', navText: '#28293a', navAccent: '#48428a',
    panel: '#fdfdff', canvas: '#e2e3ed', surface: '#ececf5', text: '#252637', muted: '#575b70',
    line: '#e0e1eb', strong: '#9699af', accent: '#51489e', danger: '#a1384a', dangerSurface: '#fcecf0' },
  { id: 'celadon', mode: 'light', name: 'settings.celadon',
    base: '#e3eceb', navText: '#223336', navAccent: '#245b5a',
    panel: '#fafdfc', canvas: '#dbe7e6', surface: '#e8f0ee', text: '#203234', muted: '#526567',
    line: '#d9e6e3', strong: '#8caaa6', accent: '#286763', danger: '#a13843', dangerSurface: '#fbecef' },
  { id: 'parchment', mode: 'light', name: 'settings.parchment',
    base: '#ece9e4', navText: '#312d29', navAccent: '#684630',
    panel: '#fdfcf9', canvas: '#e5e1dc', surface: '#efebe5', text: '#302c2a', muted: '#655e57',
    line: '#e3ded7', strong: '#aaa095', accent: '#735239', danger: '#a13a32', dangerSurface: '#faece7' },
  { id: 'graphite', mode: 'dark', name: 'settings.graphite',
    base: '#242531', navText: '#ebeaf5', navAccent: '#c5c0ff',
    panel: '#282936', canvas: '#1b1c26', surface: '#373848', text: '#eeedf6', muted: '#b1b3c7',
    line: '#3b3d51', strong: '#696d89', accent: '#c5c0ff', danger: '#ffa5b3', dangerSurface: '#442b3a' },
  { id: 'ink', mode: 'dark', name: 'settings.ink',
    base: '#212b35', navText: '#e8f1f7', navAccent: '#9bd5e9',
    panel: '#25323e', canvas: '#17212c', surface: '#344552', text: '#eaf1f7', muted: '#a5b8c8',
    line: '#394c5a', strong: '#647f93', accent: '#9bd5e9', danger: '#f9a7b0', dangerSurface: '#3c2a38' },
  { id: 'lamplight', mode: 'dark', name: 'settings.lamplight',
    base: '#2b2829', navText: '#f1eae5', navAccent: '#ebc39f',
    panel: '#322e2e', canvas: '#211e20', surface: '#423b3b', text: '#f1ebe6', muted: '#bfb0ab',
    line: '#4d4344', strong: '#806c69', accent: '#ebc39f', danger: '#ffa9a3', dangerSurface: '#472e2d' },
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
    '--nav-muted': 'color-mix(in srgb, var(--nav-ink) 80%, var(--sidebar))',
    '--nav-line': 'color-mix(in srgb, var(--nav-ink) 14%, var(--sidebar))',
    '--nav-hover': 'color-mix(in srgb, var(--nav-ink) 6%, var(--sidebar))',
    '--nav-selected': 'color-mix(in srgb, var(--nav-accent) 13%, var(--sidebar))',
    '--reader': palette.canvas,
    '--shell': palette.base,
    '--conversation-surface': 'color-mix(in srgb, var(--paper) 55%, var(--sidebar))',
    '--accent': palette.accent,
    '--accent-hover': `color-mix(in srgb, ${palette.accent} 85%, ${palette.mode === 'dark' ? 'white' : 'black'})`,
    '--soft': 'color-mix(in srgb, var(--accent) 12%, var(--paper))',
    '--hover': palette.surface,
    '--field': 'color-mix(in srgb, var(--ground) 70%, var(--paper))',
    '--selection': `color-mix(in srgb, ${palette.accent} 35%, ${palette.panel})`,
    '--strong-line': palette.strong,
    '--user-message': 'color-mix(in srgb, var(--accent) 9%, var(--paper))',
    '--raised': palette.mode === 'dark' ? 'color-mix(in srgb, var(--paper) 93%, var(--ink))' : 'color-mix(in srgb, var(--paper) 96%, var(--ink))',
    '--composer': palette.mode === 'dark' ? 'var(--raised)' : 'color-mix(in srgb, var(--paper) 65%, white)',
    '--overlay': palette.mode === 'dark' ? '#0a0b1280' : 'color-mix(in srgb, var(--ink) 21%, transparent)',
    '--danger': palette.danger,
    '--danger-soft': palette.dangerSurface,
    '--danger-line': `color-mix(in srgb, ${palette.danger} 40%, ${palette.panel})`,
    '--on-accent': palette.mode === 'dark' ? palette.base : '#fff',
    '--header-ink': 'var(--ink)',
    '--header-muted': 'var(--muted)',
    '--shadow':
      palette.mode === 'dark' ? '0 8px 30px #0003' : '0 8px 30px color-mix(in srgb, var(--ink) 7%, transparent)',
    '--floating-shadow':
      palette.mode === 'dark'
        ? '0 2px 4px #08091366, 0 12px 32px #08091366'
        : '0 2px 4px color-mix(in srgb, var(--ink) 8%, transparent), 0 12px 32px color-mix(in srgb, var(--ink) 15%, transparent)',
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
    light: palettesByMode.light.map(palette => palette.id),
    dark: palettesByMode.dark.map(palette => palette.id),
  },
  themeStoragePrefix,
};

// The page embeds these functions as text, without the variables in this file.
function readAppearance(options: typeof appearanceOptions, storage?: Pick<Storage, 'getItem'>, prefersDark = false) {
  const { defaults, palettes, themeStoragePrefix } = options;
  const savedMode = storage?.getItem('research-theme');
  const mode = savedMode === 'light' || savedMode === 'dark' ? savedMode : defaults.mode;
  const resolvedMode: ColorMode = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;

  function positiveNumber(key: string, fallback: number) {
    const value = Number(storage?.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }
  function theme(mode: ColorMode): ThemeSettings {
    const prefix = themeStoragePrefix[mode];
    const ids = palettes[mode];
    const saved = storage?.getItem(`${prefix}-palette`);
    return {
      palette: saved && ids.includes(saved) ? saved : ids[0],
      custom: storage?.getItem(`${prefix}-custom-active`) === 'true',
      css: storage?.getItem(`${prefix}-custom-css`) ?? '',
    };
  }
  const font = storage?.getItem('research-reading-font');
  const readingFont = font === 'serif' || font === 'sans' ? font : defaults.readingFont;
  return {
    mode, resolvedMode, readingFont,
    fontSize: positiveNumber('research-font-size', defaults.fontSize),
    interfaceScale: positiveNumber('research-ui-scale', defaults.interfaceScale),
    light: theme('light'),
    dark: theme('dark'),
  };
}

export type Appearance = ReturnType<typeof readAppearance>;
export const defaultAppearance = readAppearance(appearanceOptions);

export function readBrowserAppearance() {
  return readAppearance(appearanceOptions, localStorage, matchMedia(colorSchemeQuery).matches);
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
}

export const appearanceScript = `(${applyAppearance.toString()})((${readAppearance.toString()})(` +
  `${JSON.stringify(appearanceOptions)}, localStorage, matchMedia(${JSON.stringify(colorSchemeQuery)}).matches));`;
