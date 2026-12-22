# ADR 14: Own caption line splitting and caption settings

Status: Accepted (2026-12-22). Replaces `@remotion/captions` `createTikTokStyleCaptions` for line splitting.

## Context
Captions were grouped into lines by time window (`createTikTokStyleCaptions`, 1.4 s). That produced lines of uneven length, broke sentences at odd places and left single words alone ("work." after a pause). Phase 1 also fixed font size and position in code.

## Decision
- **`src/caption-pages.ts` (pure, unit-tested) splits caption words into lines:**
  1. A line never spans a sentence end (. ! ?) or a pause longer than 700 ms.
  2. A line has at most `maxChars` characters (default 42, the usual subtitle guideline). A single longer word gets its own line.
  3. A longer phrase is split into the fewest lines that fit, balanced in length (dynamic programming), preferring breaks after a comma, semicolon or colon unless the lines would become very uneven.
  4. No single-word lines when avoidable: a lone word joins the line before it (same sentence) or after it, if the result fits.
  5. A line shows from its first word until the next line starts, or 500 ms after its last word.
- **New optional `captions` object in scenes.json** (schema change):
  ```json
  "captions": { "enabled": true, "position": "bottom", "fontSize": 52, "maxChars": 42 }
  ```
  All fields are optional with these defaults. `position` is `bottom` or `top`. The band reserved for captions moves with them and scales with `fontSize`, and with `enabled: false` scenes use the full frame.
- `@remotion/captions` is no longer a direct dependency (it remains installed through `@remotion/install-whisper-cpp`).

## Evidence (demo, 2026-12-22)
34 lines, longest 42 characters, 0 single-word lines (before: a lone "work." line). 18 unit tests; 8 deliberate breakages of the rules (sentence and pause breaks, comma preference, balance, lone-word penalty and merge, line end time, maxChars) are each caught.

## Consequences
- Line breaks are predictable and testable, and they don't depend on speaking speed.
- Balancing can split a number phrase ("…to twelve / hundred per second…"). Fix by rewording or a smaller `maxChars` if it matters.
- Captions are one line only. Two-line captions would need a change to the line-splitting rules.
