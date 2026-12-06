import './ThemeSwatch.css';

import type { CSSProperties } from 'react';

import { paletteTokens } from '../appearance';
import type { Palette } from '../palettes';

export function ThemeSwatch({ palette }: { palette: Palette }) {
  return <span className="palette-swatch" data-radii={palette.radii ?? 'soft'} aria-hidden="true"
    style={paletteTokens(palette) as CSSProperties}>
    <i /><i /><i />
  </span>;
}
