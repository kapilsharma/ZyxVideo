// Lays scenes on the timeline from Whisper word timestamps (ADR 3).
// This is the only place scene durations are computed. Pure functions: no fs,
// so it runs in the Node scripts; the result is passed to Remotion as props.
import type { ScenesFile } from "./schema";
import { similarity, tokenize } from "./text";
import type { Word } from "./words";

// Visual lead: a scene appears this long before its first word is spoken.
const LEAD_MS = 150;
// The last scene holds this long after its last word.
const TAIL_MS = 600;
// A scene fails if fewer than this share of its narration words were heard.
const MIN_MATCH_RATIO = 0.5;
// Two words count as the same word at or above this similarity ("queue" / "queues").
const SIMILAR = 0.75;
// The acceptance check: a scene may be at most narration + this.
export const MAX_PADDING_MS = 1000;

export type SceneWord = { text: string; fromFrame: number; toFrame: number }; // relative to scene

export type TimedScene = {
  id: string;
  from: number; // first frame
  durationInFrames: number;
  words: SceneWord[]; // this scene's script words with spoken times, for cues (bullets etc.)
  narrationMs: { start: number; end: number }; // first word start -> last word end
  matchRatio: number;
};

export type Timeline = {
  scenes: TimedScene[];
  // Caption words: the script's narration text, timed from the recording (ADR 10).
  captions: Word[];
  durationInFrames: number;
  warnings: string[];
};

export class TimingError extends Error {}

type Step = { i: number; j: number }; // narration token i aligned to heard token j

// Global alignment (edit distance) between what the script says and what Whisper heard.
// Tolerates dropped, extra and slightly different words.
const align = (script: string[], heard: string[]): Step[] => {
  const n = script.length;
  const m = heard.length;
  const W = m + 1;
  const cost = new Float64Array((n + 1) * W);
  for (let i = 0; i <= n; i++) cost[i * W] = i;
  for (let j = 0; j <= m; j++) cost[j] = j;
  const sub = (i: number, j: number) => {
    const s = similarity(script[i], heard[j]);
    return s === 1 ? 0 : s >= SIMILAR ? 0.4 : 1.2; // a wrong word costs more than skipping one
  };
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      cost[i * W + j] = Math.min(
        cost[(i - 1) * W + (j - 1)] + sub(i - 1, j - 1),
        cost[(i - 1) * W + j] + 1, // script word not heard
        cost[i * W + (j - 1)] + 1, // extra heard word
      );
    }
  }
  const steps: Step[] = [];
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const here = cost[i * W + j];
    const s = sub(i - 1, j - 1);
    if (here === cost[(i - 1) * W + (j - 1)] + s) {
      if (s < 1) steps.push({ i: i - 1, j: j - 1 });
      i--;
      j--;
    } else if (here === cost[(i - 1) * W + j] + 1) {
      i--;
    } else {
      j--;
    }
  }
  return steps.reverse();
};

export const buildTimeline = (spec: ScenesFile, words: Word[]): Timeline => {
  const fps = spec.fps;
  const toFrame = (ms: number) => Math.round((ms / 1000) * fps);

  // Script words as displayed ("trade-offs,") and their normalised tokens ("trade", "offs").
  const display: { text: string; scene: number }[] = [];
  const script: { token: string; scene: number; display: number }[] = [];
  spec.scenes.forEach((scene, s) => {
    for (const text of scene.narration.split(/\s+/).filter(Boolean)) {
      display.push({ text, scene: s });
      for (const token of tokenize(text)) script.push({ token, scene: s, display: display.length - 1 });
    }
  });

  // Heard tokens, each pointing back at its Whisper word.
  const heard: { token: string; word: number }[] = [];
  words.forEach((w, k) => {
    for (const token of tokenize(w.text)) heard.push({ token, word: k });
  });

  if (heard.length === 0) {
    throw new TimingError("words.json has no words. Is voice.mp3 silent or the wrong file?");
  }

  const steps = align(
    script.map((t) => t.token),
    heard.map((t) => t.token),
  );

  // Per scene: matched heard words.
  const matched: number[][] = spec.scenes.map(() => []);
  for (const { i, j } of steps) matched[script[i].scene].push(heard[j].word);

  const errors: string[] = [];
  const spans = spec.scenes.map((scene, s) => {
    const total = script.filter((t) => t.scene === s).length;
    const hits = matched[s];
    const ratio = total === 0 ? 0 : hits.length / total;
    if (ratio < MIN_MATCH_RATIO) {
      errors.push(
        `scene "${scene.id}" (#${s + 1}): only ${hits.length} of ${total} narration words were found in the recording.\n` +
          `    narration: "${scene.narration}"`,
      );
      return null;
    }
    return {
      start: words[Math.min(...hits)].startMs,
      end: words[Math.max(...hits)].endMs,
      firstWord: Math.min(...hits),
      lastWord: Math.max(...hits),
      ratio,
    };
  });
  if (errors.length) {
    throw new TimingError(
      `Narration does not match the recording:\n  ${errors.join("\n  ")}\n` +
        `  Fix the narration text in scenes.json, or re-record and run npm run captions.`,
    );
  }
  const ok = spans as NonNullable<(typeof spans)[number]>[];

  for (let s = 1; s < ok.length; s++) {
    if (ok[s].firstWord <= ok[s - 1].lastWord) {
      throw new TimingError(
        `scene "${spec.scenes[s].id}" overlaps the scene before it in the recording. Are the scenes in spoken order?`,
      );
    }
  }

  // Heard words between one scene's last match and the next scene's first match belong to the
  // earlier scene (a misheard last word like "work" -> "for." still counts as its speech).
  ok.forEach((span, s) => {
    const lastHeard = s + 1 < ok.length ? ok[s + 1].firstWord - 1 : words.length - 1;
    if (lastHeard > span.lastWord) {
      span.lastWord = lastHeard;
      span.end = words[lastHeard].endMs;
    }
  });

  // Scene boundaries: each scene starts just before its first word and runs until the next scene starts.
  const lastEnd = words[ok[ok.length - 1].lastWord].endMs;
  const startsMs = ok.map((span, s) =>
    s === 0 ? 0 : Math.max(words[ok[s - 1].lastWord].endMs, span.start - LEAD_MS),
  );
  const endMs = lastEnd + TAIL_MS;

  const captions = timeScriptWords(display, script, heard, steps, words);

  const warnings: string[] = [];
  const scenes: TimedScene[] = spec.scenes.map((scene, s) => {
    const from = toFrame(startsMs[s]);
    const to = s + 1 < spec.scenes.length ? toFrame(startsMs[s + 1]) : toFrame(endMs);
    const durationInFrames = Math.max(1, to - from);
    const narration = ok[s].end - ok[s].start;
    const padding = (durationInFrames / fps) * 1000 - narration;
    if (padding > MAX_PADDING_MS) {
      warnings.push(
        `scene "${scene.id}" is ${(padding / 1000).toFixed(2)}s longer than its narration (limit ${MAX_PADDING_MS / 1000}s). Long pause in the recording?`,
      );
    }
    const sceneWords = captions
      .filter((_, x) => display[x].scene === s)
      .map((w) => ({
        text: w.text,
        fromFrame: toFrame(w.startMs) - from,
        toFrame: toFrame(w.endMs) - from,
      }));
    return {
      id: scene.id,
      from,
      durationInFrames,
      words: sceneWords,
      narrationMs: { start: ok[s].start, end: ok[s].end },
      matchRatio: ok[s].ratio,
    };
  });

  return { scenes, captions, durationInFrames: toFrame(endMs), warnings };
};

// Times each script word from the recording. A matched word takes its heard word's time.
// Unmatched script words between two matched ones take the times of the unmatched heard
// words in the same gap (so "Queues" gets the time of a misheard "Cues"), or are spread
// evenly across the gap when nothing was heard there.
const timeScriptWords = (
  display: { text: string; scene: number }[],
  script: { display: number }[],
  heard: { word: number }[],
  steps: Step[],
  words: Word[],
): Word[] => {
  const anchor: (number | null)[] = display.map(() => null); // display word -> heard word index
  for (const { i, j } of steps) {
    const d = script[i].display;
    if (anchor[d] === null) anchor[d] = heard[j].word;
  }
  const startOf = (k: number) => (k < 0 ? 0 : k >= words.length ? words[words.length - 1].endMs : words[k].startMs);
  const starts: number[] = [];
  let d = 0;
  let prevHeard = -1;
  while (d < display.length) {
    if (anchor[d] !== null) {
      starts[d] = words[anchor[d]!].startMs;
      prevHeard = anchor[d]!;
      d++;
      continue;
    }
    // Gap of unmatched script words [d, e) between heard words prevHeard and nextHeard.
    let e = d;
    while (e < display.length && anchor[e] === null) e++;
    const nextHeard = e < display.length ? anchor[e]! : words.length;
    const gapHeard = Math.max(0, nextHeard - prevHeard - 1);
    const k = e - d;
    for (let t = 0; t < k; t++) {
      if (gapHeard > 0) {
        starts[d + t] = words[prevHeard + 1 + Math.floor((t * gapHeard) / k)].startMs;
      } else {
        // Interpolate from the previous heard word's start (its end can equal the next start).
        const a = prevHeard < 0 ? 0 : words[prevHeard].startMs;
        const b = startOf(nextHeard);
        starts[d + t] = a + ((b - a) * (t + 1)) / (k + 1);
      }
    }
    d = e;
  }
  // Several script words on one heard word ("200" -> "two hundred"): share its duration.
  for (let x = 0; x < starts.length; ) {
    let y = x + 1;
    while (y < starts.length && starts[y] === starts[x]) y++;
    if (y - x > 1) {
      const chars = display.slice(x, y).reduce((n, w) => n + w.text.length, 0);
      const span = Math.min(y < starts.length ? starts[y] - starts[x] : Infinity, 150 + 70 * chars);
      for (let z = x + 1; z < y; z++) starts[z] = starts[x] + (span * (z - x)) / (y - x);
    }
    x = y;
  }
  // Keep starts increasing, then end = next start, capped by an estimate of the word's length.
  for (let x = 1; x < starts.length; x++) starts[x] = Math.max(starts[x], starts[x - 1] + 1);
  return display.map((w, x) => {
    const next = x + 1 < starts.length ? starts[x + 1] : Infinity;
    const end = Math.min(next, starts[x] + 150 + 70 * w.text.length);
    return { text: w.text, startMs: starts[x], endMs: Math.max(starts[x] + 1, end) };
  });
};
