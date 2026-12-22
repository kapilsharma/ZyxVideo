# ADR 4: Voice is Kapil's own recording; local TTS optional

Status: Accepted (2026-12-20). Confirmed 2026-12-22: Kapil records `voice.mp3`; Piper not used for now.

## Context
Zero running cost and no API keys.

## Decision
Use Kapil's own recording as `voice.mp3`. A local TTS such as Piper may be added later.

## Consequences
- More natural voice, but a recording step per video.
- Avoids another downloaded executable that App Control might block.
