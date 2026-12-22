# ADR 10: Captions show the script text, timed by the recording

Status: Accepted (2026-12-22). Supersedes the last consequence of ADR 8 ("captions show what Whisper heard").

## Context
On Kapil's first real recording, `base.en` timing was accurate (within ~0.1 s at every pause), but several words were misheard and showed up in the captions: "trade-offs" → "great offs", "queue depth" → "queue dabs", "Queues" → "Cues", "twelve hundred" → "12,000" (while the chart showed 1.2k/s). The narration in `scenes.json` is what the speaker reads, and it matches the slides.

Options considered: a bigger model (`small.en`, 466 MB, 2–3x slower, fewer but still some errors), script text, or both. Kapil chose script text.

## Decision
- Caption words are the narration words from `scenes.json`, exactly as written (including punctuation).
- `src/timing.ts` times each script word from the alignment (ADR 8):
  - matched word → the start of the heard word it matched;
  - unmatched words between two matched ones → the starts of the unmatched heard words in the same gap (in proportion), or spread evenly when nothing was heard there;
  - several script words on one heard word ("200" → "two hundred") share that word's duration.
- `timeline.captions` replaces the raw Whisper words in the Remotion props. Scene cues (bullet reveals) use the same script words.
- Whisper output (`words.json`) is still the only source of timing.

## Consequences
- Captions are always spelled as written and match on-screen numbers and terms.
- If the speaker ad-libs, the captions show the script words, not the ad-lib. Validation still requires ≥50% of each scene's words to be heard; larger rewrites mean updating the narration.
- The model can stay small and fast (`base.en`).
