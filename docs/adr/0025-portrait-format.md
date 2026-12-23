# ADR 25: Portrait output format for mobile video

Status: Accepted (2026-12-23). GitHub issue #1.

## Context
Videos were landscape only (1920x1080). The 90-second videos suit mobile feeds better: YouTube Shorts, Instagram Reels, LinkedIn and Facebook all want portrait 9:16. Every scene component was written for a 1920x1080 canvas, with fixed paddings, font sizes and SVG drawing areas. On mobile, the platforms cover the top and bottom of the frame with their own buttons and text.

## Decision
- **Schema (contract change):** optional `"format": "landscape" | "portrait"` in scenes.json, default `landscape`. Portrait is 1080x1920; the draft is 720x1280 (the same 2/3 scale).
- **`--format landscape|portrait` flag** on `render`, `render:draft`, `preview` and `validate` overrides the file, so one project (one recording, one words.json) can come out in both shapes. Portrait files get `-portrait` in the name (`out/<name>-portrait.mp4`, `out/<name>-portrait-draft.mp4`), so the two shapes don't overwrite each other.
- **Sizes come from one pure module**, `src/format.ts` (`layoutFor(format)`), read in components through `useLayout()`. That hook reads the composition's shape, which `Root.tsx` sets from `spec.format` in `calculateMetadata`. The landscape values are exactly the old constants, so landscape renders are pixel-identical (all 12 visual references matched unchanged).
- **Portrait layout:**
  - Safe areas: 160 px at the top and 300 px at the bottom stay clear of content and captions, because the platforms' UI covers them. Captions sit just above the bottom safe area.
  - Padding is 72 px. Title, heading and bullet fonts are slightly smaller than in landscape.
  - Charts get tall drawing areas (2D: 900x1000; 3D: 960x900), and the x-axis thins out after 6 labels instead of 12.
  - Flow diagrams are transposed: grid columns become rows, so a left-to-right flow runs top to bottom.
  - Split panels stack top and bottom, with the "VS" divider between them.
  - Table cells may wrap to 2 lines, so the font is sized to the longest word, not the whole cell. In the demo this took the table text from 26 px to about 43 px.
- **Caption lines** are capped at what fits on one line of the caption box (`captionLineChars`): about 32 characters in portrait at 52 px. Landscape at the default font keeps 42. In landscape the cap only applies when a very large font is combined with a long `maxChars`.
- **Readability warnings** (`src/fit.ts`, shown by validate, render and preview):
  - Code that would show below 30 px, with the longest line length that still fits (43 characters in portrait).
  - A table at its minimum font size.
  - A portrait 3D chart with more than 5 categories.
  The narrow frame can't fix these by layout alone; the script has to change.
- `npm run test:visual` renders every check in both formats: 24 references, with portrait ones named `portrait-*.png`. `--update` now rewrites only the references whose pixels changed.

## Consequences
- One project, two shapes. A landscape-first script may need shorter code lines and fewer 3D categories to read well in portrait; the warnings say which scenes.
- Square (1:1) was not added. It would be a third `layoutFor` entry plus its visual references.
- Safe-area sizes are estimates of the platforms' overlays, not measured per platform. Change them in one place (`src/format.ts`) if a platform covers more.
- The visual checks take about 15 s longer (two render passes).
