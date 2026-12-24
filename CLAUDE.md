# Font and colour preferences

All values are defined as CSS variables in `assets/css/global.css`, which is the source of truth. Use `var(--...)` in other stylesheets, never hard-coded colours or font names.

## Fonts
- Outfit for everything: headings, nav, tabs, paragraphs, tables and dates.
- I like the Outfit headings at weight 500. Don't change them.
- No serif fonts. I tried Source Serif 4 for paragraphs and didn't like it.
- Keep text consistent on every page: same font, and 18px paragraphs (`--text-size`).
- JetBrains Mono is only for code and the footer.

## Colours
- Light theme only, on warm white paper. No dark mode.
- Background `#fcfbf7`, text `#1f2430`, muted text `#5b606b`.
- Accent: banknote green `#14402f`. Hover: rust `#b0441a`.
- Plots: curve `#1f5f8b`, highlight `#b0441a`, error `#b3224f`, axis `#6b6f78`, grid `#e4e2da`.

## Legends of numerical analysis (blog)
- Banknote-style, engraved artwork carries the colour. The page around it stays quiet and matches the rest of the site.
- One ink colour per era, each with a pale tint behind it (`--ink-*` and `--tint-*` in `global.css`).
  - Before 1800: green `#14402f`
  - 1800s: rust `#b0441a`
  - 1900–1950: blue `#1f5f8b`
  - After 1950: plum `#5b3a86`
