# ADR 22: Drawn 3D bar charts (phase 3), without a 3D engine

Status: Accepted (2026-12-22)

## Context
Phase 3 of the design pack is "optional 3D charts". Two routes were compared:
- Remotion's React Three Fiber integration (`@remotion/three`, `three`, `@react-three/fiber`): true 3D with any camera and lighting, but three new dependencies (~1 MB), and WebGL on a laptop without a useful GPU renders several times slower and less deterministically.
- A drawn 3D look in SVG: a projection of boxes with shaded faces.

Kapil chose the drawn route.

## Decision
- New scene type `chart3d` (schema change):
  ```json
  { "type": "chart3d", "heading": "Messages per minute", "unit": "k", "camera": "swing",
    "categories": ["10:02", "10:03"],
    "series": [{ "name": "Consumers", "values": [6, 6.2] }, { "name": "Backlog", "values": [0, 3.5] }] }
  ```
  - 2–12 categories, 1–4 series (rows, front first). Each series needs one value per category, and values must be ≥ 0. Validation names the series.
  - `camera`: `fixed` (32°, default) or `swing` (angle moves 24–40° over 8 s).
- **Drawing** (`src/chart3d.ts`, pure, unit-tested): an oblique projection where depth goes up-right at the camera angle. Each bar has a front face, a darker right side and a lighter top. Drawing order is back rows first, then left to right. There is a floor, gridlines on the back wall with tidy values (shared `src/chart-scale.ts` with the 2D chart), category labels on the front edge, and row names at the right.
- **Cues:** a row grows when its name is spoken. Rows are independent, so they may grow in any order. Bars are staggered 0.1 s left to right, with a 0.6 s ease-out each.
- **Labels:** drawn after all bars, so none is hidden. Zeros are never labelled. Back rows are labelled only where the bar rises about 40 px above every bar in front of it. At most one decimal ("14.2k").
- Layout reserves room for the widest and tallest camera angle, so the swing never clips.

## Consequences
- No new dependencies. Renders as fast as the 2D chart, and is covered by the visual checks (fixture scene `chart3d`).
- Not a free 3D camera: no orbiting, perspective or lighting. Revisit React Three Fiber only if those are needed.
- Demo s5 (previously a 2D bar chart) is now a 3D "Consumers vs Backlog" chart on the same recording. The 2D bar chart remains in the visual-check fixture and the scene types table.
