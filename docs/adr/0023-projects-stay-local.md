# ADR 23: The whole projects/ folder stays local

Status: Accepted (2026-12-22). Extends ADR 12 (recordings stay local).

## Context
The repository became public (github.com/kapilsharma/ZyxVideo). ADR 12 kept recordings and `words.json` out of git, but the rest of `projects/` (scripts, scene files, images, the visual-test fixture) was tracked. Kapil's real video projects should not be published by default.

## Decision
- `.gitignore` ignores all of `projects/`.
- A tracked sample lives in `examples/demo/` (scenes.json, script.md, diagram). To use it: copy it to `projects/demo/`.
- Visual-check assets moved to `tests/visual/assets/`. `npm run test:visual` copies them into `projects/_visual/` and generates the silent track on each run.
- Verified before the change: no recording of Kapil's voice is in the history (the committed `voice.mp3` versions are the sine tone and the Windows test voice).

## Consequences
- New videos never reach the public repo unless deliberately copied into `examples/`.
- When the demo changes, update `examples/demo/` to match (CLAUDE.md).
- History still contains the old tracked demo files and the test-voice MP3s (not personal); see the privacy review of 2026-12-22.
