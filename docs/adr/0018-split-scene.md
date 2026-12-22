# ADR 18: Two-column (split) scene

Status: Accepted (2026-12-22)

## Context
System design explanations often contrast two things: happy path vs failure, before vs after, sync vs async. A table (ADR 17) suits many short comparisons; this need is two short lists, or a list next to a picture.

## Decision
- New scene type `split` (schema change):
  ```json
  { "type": "split", "heading": "…", "divider": "vs",
    "left":  { "title": "Happy path", "tone": "good", "items": ["Handle the message", "Acknowledge it"] },
    "right": { "title": "Crash before ack", "tone": "bad", "image": "crash.svg" } }
  ```
  - Each panel has exactly one of `items` (1–6 bullets) or `image` (a file in the project folder, checked to exist). `title` is optional.
  - `tone`: `neutral` (blue), `good` (green), `bad` (red) colours the panel's top bar, title and bullets.
  - `divider`: `line` (default; a gap) or `vs` (a round "VS" badge, shown when the right panel appears).
- **Cues** (`src/split.ts`, pure and unit-tested): everything appears in reading order (left title, left items, right title, right items), each when spoken. This is the bullet rule. The left panel is visible from the start. The right panel appears with its title, or with its first item if it has no title.
- **Layout:** the panels size to their content, have equal height, and are centred in the space below the heading.
- `imageFile` validation is shared by the image scene and split panels.

## Also fixed (found while building this)
Remotion's `AbsoluteFill` always sets `height: 100%`, which overrides a `top`/`bottom` inset. The band reserved for captions (ADR 14) therefore never took effect: every scene was laid out on the full frame, and tall content could sit behind captions. `src/layout.ts` now sets `height: "auto"` with the inset, with regression tests. All scenes now lay out above the captions; titles, charts and diagrams moved up slightly.

## Consequences
- Name each item in the narration so it appears on cue.
- Long items wrap inside the panel; more than about 4 items per side gets crowded.
- In the demo, s7 (the consumer code scene) becomes a split on the same recording; s6 remains the code sample.
