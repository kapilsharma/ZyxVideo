# ADR 3: Timing comes from Whisper word timestamps

Status: Accepted (2026-12-20)

## Context
Hand-typed durations drift from the voiceover and make captions go out of sync.

## Decision
Whisper produces `words.json` (word-level timestamps). Each scene's start and end come from matching its `narration` against those words. Captions use the same words.

## Consequences
- No durations are typed by hand.
- Needs a local Whisper install and a model download (choice recorded in ADR 7).
- If narration and recording differ too much, validation fails and names the scene.
