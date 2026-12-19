# Archetypes

Each archetype is a recipe, not a brand. Pick one to decide what kind of design fits, then use its library kin in `index.json` as concrete references.

### 1. High-End Agency (Linear / Apple-tier)
- **When:** premium products, launches, anything that must feel expensive.
- **Type:** large display scale, tight leading, wide measure; one UI sans.
- **Color:** off-black on warm/cool near-white; single restrained accent; calibrated low-chroma.
- **Space:** generous macro-whitespace; asymmetric grids; edge tension.
- **Depth:** hairline borders + subtle layered elevation; shadows rare.
- **Motion:** precise, fast, `ease-out`; scroll-reveals with restraint.
- **Library kin:** `linear-app`, `apple`, `vercel`, `stripe`, `superhuman`, `premium`.

### 2. Editorial Minimalism
- **When:** content, docs, marketing with a literary tone.
- **Type:** serif or refined sans for headings; strict 60-75ch measure; strong scale contrast.
- **Color:** paper/ink neutrals; one ink accent.
- **Space:** column grids, lots of air, baseline rhythm.
- **Depth:** flat; rules and whitespace separate, not boxes.
- **Library kin:** `editorial`, `warm-editorial`, `kami`, `notion`, `modern`, `wired`, `publication`.

### 3. Industrial Brutalism / Tactical
- **When:** data-heavy dashboards, dev tools, declassified-blueprint vibe.
- **Type:** monospace or grotesque; extreme scale contrast; mono kickers/labels.
- **Color:** utilitarian (black/white + one signal color); analog textures optional.
- **Space:** rigid modular grids, high density, visible structure.
- **Depth:** hard edges, thick borders, no soft shadows.
- **Library kin:** `brutalism`, `neobrutalism`, `mono`, `warp`, `voltagent`, `theverge`.

### 4. Warm Soft-SaaS
- **When:** friendly consumer/productivity apps, onboarding-heavy products.
- **Type:** rounded humanist sans; medium scale contrast.
- **Color:** warm neutrals + a friendly accent; soft pastels as support.
- **Space:** comfortable padding, soft radii, dense bento grids: tight content-rich tiles, never large mostly-empty blocks.
- **Depth:** soft shadows allowed, chunky tactile elements optional.
- **Library kin:** `duolingo`, `lingo`, `friendly`, `intercom`, `zapier`, `xiaohongshu`.

### 5. Dark-Tech / Cinematic
- **When:** AI, crypto, gaming, infra: high-drama dark surfaces.
- **Type:** tight sans or mono; bright type on dark.
- **Color:** void-black surfaces, neon/gradient accents, desaturated supporting hues.
- **Space:** bounded media at dramatic scale; the drama comes from contrast and type, not from filling the viewport.
- **Depth:** glow, gradient, glass, used once each, never stacked.
- **Library kin:** `elevenlabs`, `runwayml`, `cursor`, `revolut`, `spacex`, `cosmic`, `shopify`.

### 6. Morphism & Effects
- **When:** a specific tactile gimmick is the point.
- **Use the matching spec directly** rather than improvising: `glassmorphism`, `claymorphism`, `neumorphism`, `skeumorphism`, `gradient`, `neon`. Their `DESIGN.md` carries strict execution rules.

## Reading a `DESIGN.md`

- **Measured** (2,087 of 2,144): YAML frontmatter holds the values (`colors`, `typography`, `rounded`, `spacing`, `components`); the prose below explains how they are used. Emoji on the live site appear as code points such as `[U+2605]`; render them as an icon or words, never as the glyph.
- **Hand-written** (57, mostly style families such as brutalism or claymorphism): numbered prose sections for theme, color roles, typography, spacing, components and motion.

A measured value is what the site shipped. Brand sites use off-scale px, contrast below AA and proprietary fonts. When applying one: snap spacing to the project's scale, fix failing contrast, substitute a licensed or open face, and say which values you changed. A spec that calls for full-bleed photography or a screen-filling hero keeps its identity (palette, type scale, contrast) but does not get to leave large areas without content.
