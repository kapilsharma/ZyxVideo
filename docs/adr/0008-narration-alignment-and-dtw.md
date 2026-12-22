# ADR 8: Scene timing by aligning narration to Whisper DTW word times

Status: Accepted (2026-12-22)

## Context
ADR 3 says scene timing comes from Whisper. We need (a) word times accurate enough for captions (target ±0.3 s), and (b) a robust way to find where each scene's narration is in the recording, even when the speaker or Whisper changes a word.

Measured on 2026-12-22 against ffmpeg silence detection:
- Whisper segment offsets (`startMs`/`endMs` from `toCaptions`) stretch words over pauses by up to **1.5 s**.
- DTW token timestamps (`timestampMs`) land ~0.09 s after the word starts. In whisper.cpp 1.9, DTW is **silently disabled while flash attention is on** (the default), so it needs `--no-flash-attn`.

## Decision
1. `scripts/transcribe.ts` runs whisper.cpp with `--dtw base.en --no-flash-attn`. A word's start is its DTW time minus 80 ms. Its end is the next word's start, capped at `150 + 70 × characters` ms. Sub-word tokens and punctuation merge into the previous word. Output is `words.json` with the voice file's SHA-1, so a re-recorded voice is detected.
2. `src/timing.ts` normalises both texts (lowercase, no punctuation, "2" = "two") and runs one global edit-distance alignment of all narration tokens against all heard tokens. Near-identical words count as matches.
3. A scene fails validation, naming the scene, if fewer than 50% of its narration words were heard, or if scenes come out of spoken order.
4. Heard words between two scenes' matches count toward the earlier scene (a misheard last word still counts as its speech). Scene *i* starts 150 ms before its first word (scene 1 starts at 0) and ends where scene *i+1* starts. The last scene ends 600 ms after its last word. A scene longer than narration + 1 s is a warning, not an error, because the silence is in the recording (trimming it is F6).
5. Timing runs in Node (`scripts/lib.ts`). The result goes to Remotion in the props file as `{ project, spec, timeline }` (caption words in `timeline.captions`, ADR 10). Components never read files.

## Consequences
- `src/schema.ts` is unchanged: scenes.json still has no durations.
- Scenes receive their own spoken words (`timed.words`), so components can cue on speech. Bullets reveal an item when one of its words is spoken, and fall back to even spacing.
- Narration in scenes.json must stay close to what is actually said. Small slips are tolerated; a different sentence is not.
- ~~Captions show what Whisper heard, not the script text.~~ Superseded by ADR 10: captions show the script text, timed by this alignment.
