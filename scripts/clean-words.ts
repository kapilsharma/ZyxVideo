// Whisper output (toCaptions) -> clean words for words.json. Pure function, unit-tested
// in tests/clean-words.test.ts. Used by scripts/transcribe.ts.
import { tokenize } from "../src/text";
import type { Word } from "../src/words";

export type RawCaption = { text: string; startMs: number; endMs: number; timestampMs: number | null };

// DTW times land on average ~90 ms after the word starts (measured against silence
// detection on 2026-12-22), so shift them slightly earlier.
const DTW_SHIFT_MS = 80;
// Longest a word is assumed to last when a pause follows it.
const wordMaxMs = (text: string) => 150 + 70 * text.length;

// Whisper output -> clean words.
// - Start times come from DTW (timestampMs). Whisper's segment offsets stretch words over
//   pauses by up to 1.5 s; DTW stays within ~0.1 s. Offsets are only a fallback.
// - Sub-word tokens (no leading space) and punctuation merge into the previous word.
// - Markers like [BLANK_AUDIO] are dropped.
// - End = next word's start, capped by an estimate of the word's length.
export const cleanWords = (captions: RawCaption[]): { words: Word[]; usedDtw: boolean } => {
  const usedDtw = captions.some((c) => c.timestampMs !== null);
  const words: Word[] = [];
  for (const [k, c] of captions.entries()) {
    const text = c.text.trim();
    if (!text || /^\[.*\]$/.test(text) || /^\(.*\)$/.test(text)) continue;
    const hasWord = tokenize(text).length > 0;
    const continues = (k > 0 && !c.text.startsWith(" ")) || !hasWord;
    const prev = words[words.length - 1];
    if (prev && continues) {
      prev.text += text;
    } else if (hasWord) {
      const at = usedDtw && c.timestampMs !== null ? Math.max(0, c.timestampMs - DTW_SHIFT_MS) : c.startMs;
      words.push({ text, startMs: at, endMs: usedDtw ? at : c.endMs });
    }
  }
  // Whisper sometimes wraps a sentence in quotes; captions should not show them.
  for (const w of words) w.text = w.text.replace(/["“”]/g, "");
  // Keep starts strictly increasing (DTW can tie), then derive ends.
  for (let k = 1; k < words.length; k++) {
    words[k].startMs = Math.max(words[k].startMs, words[k - 1].startMs + 1);
  }
  words.forEach((w, k) => {
    const next = words[k + 1]?.startMs ?? Infinity;
    const end = usedDtw ? w.startMs + wordMaxMs(w.text) : w.endMs;
    w.endMs = Math.max(w.startMs + 1, Math.min(end, next));
  });
  return { words, usedDtw };
};
