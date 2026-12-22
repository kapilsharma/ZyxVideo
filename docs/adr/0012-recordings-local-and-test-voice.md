# ADR 12: Voice recordings stay local; Windows TTS for test voices only

Status: Accepted (2026-12-22)

## Context
The repository may be published as a portfolio piece. A voice recording is personal data. Development (steps 4–5) also needed speech before any recording existed, and a sine tone cannot be transcribed.

## Decision
- `projects/*/voice.*` and `projects/*/words.json` are gitignored. Recordings never enter git.
- `npm run test-voice -- <name> [--force]` uses the built-in Windows speech engine (System.Speech, no download) to read the narrations into the voice file. It is for **testing only**, refuses to overwrite an existing voice file without `--force`, and runs only on Windows.
- Recording advice (README): a phone or headset microphone in a quiet room; any format works (MP3, M4A, WAV, FLAC). Point `"voice"` in scenes.json at the file name.

## Consequences
- A fresh clone cannot render the demo until someone records a voice or runs `test-voice` + `captions`.
- The repo stays free of personal audio.
- TTS output is robotic and must not be used in published videos (ADR 4 still applies: Kapil's own voice first).
