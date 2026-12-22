// Silence trimming (F6, ADR 13). Pure functions: given the silences ffmpeg found in the
// recording and the words Whisper heard, decide which stretches of audio to cut, and map
// times from the original recording onto the trimmed one. Unit-tested in tests/trim.test.ts.
import type { Word } from "./words";

export type Interval = { startMs: number; endMs: number };

export type TrimOptions = {
  maxPauseMs: number; // pauses longer than this are shortened to it
};

// Never cut closer than this to a word Whisper heard (DTW starts land ~90 ms after onset).
const WORD_GUARD_MS = 150;
// Cuts shorter than this are not worth an edit.
const MIN_CUT_MS = 100;

// Which parts of the recording to remove. Each long silence is shortened to maxPauseMs,
// keeping half of it after the speech before and half before the speech after.
// Leading silence keeps half a pause; trailing silence is handled the same way.
export const computeCuts = (silences: Interval[], words: Word[], durationMs: number, opts: TrimOptions): Interval[] => {
  const keep = opts.maxPauseMs / 2;
  const cuts: Interval[] = [];
  for (const s of [...silences].sort((a, b) => a.startMs - b.startMs)) {
    const start = Math.max(0, s.startMs);
    const end = Math.min(durationMs, s.endMs);
    if (end - start <= opts.maxPauseMs) continue;
    let cutStart = start <= 0 ? 0 : start + keep;
    let cutEnd = end >= durationMs ? durationMs : end - keep;
    // Safety: if Whisper heard a word inside this "silence" (soft speech below the noise
    // threshold), do not cut through it; keep only the part before the first such word.
    const inside = words.filter((w) => w.startMs > cutStart && w.startMs < cutEnd + WORD_GUARD_MS);
    if (inside.length) cutEnd = Math.min(cutEnd, inside[0].startMs - WORD_GUARD_MS);
    // The start is not moved for the word before the silence: its end time is only an
    // estimate (often 2-3x too long), while silencedetect measured where speech stopped,
    // and `keep` ms of silence after it are kept anyway.
    if (cutEnd - cutStart >= MIN_CUT_MS) cuts.push({ startMs: cutStart, endMs: cutEnd });
  }
  return cuts;
};

// Original time -> trimmed time. A time inside a cut maps to where the cut was made.
export const mapTime = (ms: number, cuts: Interval[]): number => {
  let removed = 0;
  for (const c of cuts) {
    if (ms >= c.endMs) removed += c.endMs - c.startMs;
    else if (ms > c.startMs) removed += ms - c.startMs;
  }
  return ms - removed;
};

export const applyCuts = (words: Word[], cuts: Interval[]): Word[] =>
  words.map((w) => {
    const startMs = mapTime(w.startMs, cuts);
    return { ...w, startMs, endMs: Math.max(startMs + 1, mapTime(w.endMs, cuts)) };
  });

export const totalCut = (cuts: Interval[]) => cuts.reduce((n, c) => n + c.endMs - c.startMs, 0);

// The parts of the recording to keep, for building the trimmed audio.
export const keptSegments = (cuts: Interval[], durationMs: number): Interval[] => {
  const keep: Interval[] = [];
  let at = 0;
  for (const c of cuts) {
    if (c.startMs > at) keep.push({ startMs: at, endMs: c.startMs });
    at = c.endMs;
  }
  if (durationMs > at) keep.push({ startMs: at, endMs: durationMs });
  return keep;
};

// Parse ffmpeg `silencedetect` output (stderr) into intervals. A silence still open at the
// end of the file ends at durationMs.
export const parseSilences = (ffmpegStderr: string, durationMs: number): Interval[] => {
  const out: Interval[] = [];
  let open: number | null = null;
  for (const m of ffmpegStderr.matchAll(/silence_(start|end): (-?[\d.]+)/g)) {
    const ms = Math.round(Number(m[2]) * 1000);
    if (m[1] === "start") open = Math.max(0, ms);
    else if (open !== null) {
      out.push({ startMs: open, endMs: ms });
      open = null;
    }
  }
  if (open !== null) out.push({ startMs: open, endMs: durationMs });
  return out;
};
