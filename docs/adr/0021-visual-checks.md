# ADR 21: Render-level visual checks

Status: Accepted (2026-12-22)

## Context
Unit tests cover the timing logic, but not what the scenes look like. A layout bug (captions covering scene content, ADR 18) went unnoticed from step 4 until a tall scene type exposed it. Checking frames by eye costs Claude ~1.2K tokens per frame (docs/cost.md).

## Decision
- `npm run test:visual` renders 11 check frames of a fixed fixture and compares them with committed reference images. `npm run test:visual -- --update` accepts new references after an intended visual change (look at them before committing).
- **Fixture** (`tests/visual/fixture.ts`): every scene type plus transitions (fade and slide), a flow highlight with curved two-way arrows, a table highlight column, a split with VS, and captions. Word timings are synthetic, so no recording is needed. Assets live in `tests/visual/assets/` and are copied into `projects/_visual/` (gitignored, served by Remotion) on each run, with a generated silent track (`silence.mp3`). Moved there by ADR 23.
- **One render pass:** a test-only composition `VisualCheck` (`src/VisualCheck.tsx`) shows, at its frame i, the real video frozen with `<Freeze>` at check frame i. A single `remotion render --sequence --frames=0-10` gives all PNGs (about 16 s at 960x540).
  - Gotcha: Remotion clamps the current frame to the composition's length. The composition must therefore be as long as the video, or every frozen frame collapses to the first few frames. The first attempt rendered 11 identical images; reviewing the references caught it.
- **Comparison without dependencies:** Remotion's ffmpeg is a minimal build (no ssim/psnr/blend filters, no rawvideo output), so `scripts/png.ts` decodes PNGs with Node's zlib, compares pixel by pixel (a pixel counts as changed if a channel differs by more than 24), and writes a diff PNG: the expected frame dimmed, changed pixels in red. `out/visual/<name>.actual.png` and `.diff.png` are written for failures.
- **Threshold:** fail above 0.01% changed pixels (~50 at 960x540). Renders were pixel-identical run to run; a 0.1% threshold missed a changed ✓ colour (0.056%), so it was tightened.

## Evidence (2026-12-22)
- Clean run: 11/11 match, 0.000% changed.
- Removing the caption-band fix: 11/11 fail (1.3–12% changed).
- Changing the table's ✓ colour: only `table` fails (0.056%); the diff shows exactly the two marks.

## Consequences
- Run `npm run test:visual` after changing any scene component, theme, layout, captions or transitions. It is not part of `npm test`, which stays fast.
- References are tied to this machine's fonts (Segoe UI, Cascadia Code) and Chrome version. On another OS or after a Remotion upgrade, expect differences: review and `--update`.
- 268 KB of reference PNGs in git.
