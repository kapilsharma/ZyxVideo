// Speech cues for scene components (pure, unit-tested in tests/cues.test.ts).
import { tokenize, wordsMatch } from "./text";
import type { SceneWord } from "./timing";

// When each item appears (frame, relative to the scene): at the first spoken word that
// matches one of the item's own words, in order. Items never mentioned in the narration
// are spread evenly between their neighbours.
export const revealFrames = (items: string[], words: SceneWord[], duration: number, fps: number) => {
  const lead = Math.round(fps * 0.4);
  const cues: (number | null)[] = [];
  let after = -1;
  for (const item of items) {
    const keys = tokenize(item).filter((t) => t.length >= 4);
    const hit = words.find(
      (w) => w.fromFrame > after && tokenize(w.text).some((t) => keys.some((k) => wordsMatch(t, k))),
    );
    cues.push(hit ? Math.max(0, hit.fromFrame - 4) : null);
    if (hit) after = hit.fromFrame;
  }
  // Fill gaps evenly between known neighbours. Virtual anchors: index -1 at `lead`,
  // index n at the scene end minus `lead`.
  const anchor = (i: number) =>
    i < 0 ? lead : i >= cues.length ? Math.max(lead + 1, duration - lead) : (cues[i] as number);
  return cues.map((cue, i) => {
    if (cue !== null) return cue;
    let prev = i - 1;
    while (prev >= 0 && cues[prev] === null) prev--;
    let next = i + 1;
    while (next < cues.length && cues[next] === null) next++;
    const a = anchor(prev);
    const b = anchor(next);
    return Math.round(a + ((b - a) * (i - prev)) / (next - prev));
  });
};
