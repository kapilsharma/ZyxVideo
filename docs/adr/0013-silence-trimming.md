# ADR 13: Silence trimming by measured silence, applied at render time

Status: Accepted (2026-12-22)

## Context
F6 (phase 1 "Should"): long pauses in a recording make scenes drag and break the "scene ≤ narration + 1 s" check. The original recording must never be changed, and captions must stay in sync after cutting.

## Decision
- **Opt-in per project** with a new optional top-level field in `scenes.json` (a schema change, hence this ADR):
  ```json
  "trimSilence": { "maxPauseMs": 500, "thresholdDb": -35 }
  ```
  Both fields are optional (defaults 500 ms and -35 dB). Without the field, nothing is trimmed.
- **Where the pauses are:** ffmpeg `silencedetect` (noise = `thresholdDb`, ≥ 200 ms) on the recording. Measured silence is trusted over Whisper's estimated word ends, which are often 2–3x too long.
- **What is cut** (`src/trim.ts`, pure and unit-tested): every silence longer than `maxPauseMs` is shortened to it, keeping half on each side. Leading and trailing silence are handled the same way. Safety: a cut never crosses a word Whisper heard inside a "silence" (soft speech below the threshold), and cuts under 100 ms are skipped.
- **Applying it:** word times are mapped onto the trimmed timeline before scene timing and captions are computed. `render` and `preview` write `<voice>.trimmed.m4a` (AAC 256 kbit/s, ~19 MB per 10 min; was WAV, ~110 MB) next to the recording (gitignored: `projects/*/*.trimmed.*`), and the video plays that file (`audio` prop). `validate` reports the cuts without writing audio. `words.json` keeps the original times, so trimming settings can change without re-running Whisper.
- **Fillers ("um", "uh") are not removed:** `base.en` usually leaves them out of the transcript, so there is nothing reliable to locate them by.

## Evidence (2026-12-22)
| Recording | Before | After (500 ms) | Longest pause after | Word start vs measured speech onset |
|---|---|---|---|---|
| Kapil, 75.9 s, tight pacing | 76.5 s video | 74.9 s (6 cuts, 1.6 s) | 547 ms (was 895) | unchanged: −111…+173 ms, mean 5 ms |
| Windows TTS, slow pacing | 90.0 s, 7 padding warnings | 74.8 s (20 cuts, 16.4 s), 0 warnings | 501 ms (was 1879) | unchanged: −51…+283 ms, mean 24 ms |

## Consequences
- A video can be tightened by changing one number in scenes.json and re-rendering. No re-recording or re-transcription is needed.
- A noisy room needs a higher `thresholdDb` (for example −30), or quiet breaths may count as speech and pauses will not be cut.
- Cuts are hard edits inside silence. With very noisy backgrounds a cut could be audible; crossfades are a possible improvement.
