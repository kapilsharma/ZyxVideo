# ADR 27: Project colours (theme setting)

Status: Accepted (2026-12-23). GitHub issue #3.

## Context
Every video had the same dark look. Five colours lived in `src/theme.ts`; about ten more were written directly into scene components (the 3D chart's row colours, flow box kinds, ✓/✗, split tones, grid lines, code highlighting). The issue asked for a CSS file with the current styles as default and room for own colours.

A CSS file does not fit here. Charts and flows are SVG whose colours are computed in code: the 3D bars' side and top faces are shaded from the row colour, flow packets take their box's colour. A stylesheet can't feed those calculations, and it would sit outside the scenes.json validation, so a typo would only show in the render.

## Decision
- **Step 1 (refactor):** every colour moved into one `Theme` object in `src/theme.ts`. Components read it through `useTheme()` (`src/scenes/useTheme.ts`, a React context provided by `Video.tsx`), never hex codes of their own. The original values became `darkTheme`; all visual references matched at 0.000%.
- **Step 2 (contract change):** optional `"theme"` in scenes.json:
  ```json
  "theme": { "preset": "light", "colors": { "accent": "#f59e0b" }, "palette": ["#0284c7", "#9333ea"] }
  ```
  - `preset`: `dark` (default, the original look) or `light`.
  - `colors`: overrides for `background`, `surface`, `text`, `muted`, `accent`, `good`, `bad`, as `#rrggbb` only (checked by the schema).
  - `palette`: chart row colours in order (1-8).
  - `resolveTheme()` builds the final theme: preset, then overrides. A new `accent` also colours service boxes, the spoken caption word and (without an own palette) the first chart row; a new `muted` also colours external boxes.
  - Only the main colours are exposed. Finer ones (grid lines, line numbers, code highlighting) come from the preset, so a light background should start from `preset: "light"`.
- **Captions** have their own colours and stay light text on a dark box in every preset, like subtitles.
- **Contrast warnings:** `validate`, `render` and `preview` warn when text, muted, accent, good or bad is too close to the background (WCAG contrast: 4.5 for text, 3 for the others). Warnings don't block rendering.
- `npm run test:visual` adds a third pass: all 12 checks in landscape with the light preset (`light-*.png`), 36 references in all.
- **Step 3, per-item colours:** an optional `"color"` (`#rrggbb`) on a 3D chart row (`series[]`), a 2D chart (all bars or the line) and a single bar (`data[]`), a flow box (`nodes[]`: outline and the dots leaving it) and a split panel. It wins over the theme: `seriesColor`, `chartColor`, `nodeColor` and `panelColor` in src/theme.ts. A visual check (`chart3d-colours`) covers it in all three passes (39 references).

## Consequences
- Omitting `theme` keeps every existing project exactly as it was.
- New scene components must take colours from `useTheme()`; a hex code in a component is a bug.
- Images (`image` scenes, split panel images) are not recoloured. A dark diagram stays dark on a light theme.
- Fonts are not part of the setting yet.
- Own item colours don't change with the preset: a colour picked for dark may need changing for light. The contrast warnings don't check item colours.
