import { classicPalettes } from './palettes-classic';
import { designPalettes } from './palettes-design';

export type ColorMode = 'light' | 'dark';
export type PaletteGroup = 'classic' | 'design';
export type PaletteRadii = 'sharp' | 'editorial' | 'soft';

export type Palette = {
  id: string; mode: ColorMode; group: PaletteGroup; radii?: PaletteRadii;
  base: string; navText: string; navAccent: string;
  panel: string; canvas: string; surface: string; text: string; muted: string;
  line: string; strong: string; accent: string; danger: string; dangerSurface: string;
};

// The first palette for each mode is its default.
export const palettes = [...classicPalettes, ...designPalettes];
export const colorModes = ['light', 'dark'] as const;
export const paletteGroups = ['classic', 'design'] as const satisfies readonly PaletteGroup[];
export const palettesByMode = {
  light: palettes.filter(palette => palette.mode === 'light'),
  dark: palettes.filter(palette => palette.mode === 'dark'),
};
