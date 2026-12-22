// Two-column (split) scene cues (ADR 18). Pure, unit-tested in tests/split.test.ts.
import { revealFrames } from "./cues";
import type { SplitPanel, SplitScene } from "./schema";
import type { SceneWord } from "./timing";

export type PanelCues = { panel: number; title: number | null; items: number[] };

// Everything in a split scene appears in reading order: left title, left items, right title,
// right items, each when spoken (the bullet rule). A panel itself appears with its first entry.
// An image panel with no title appears at its evenly spaced slot.
export const splitCues = (scene: SplitScene, words: SceneWord[], duration: number, fps: number) => {
  const entries: string[] = [];
  const slots = (p: SplitPanel) => {
    const title = p.title !== undefined ? entries.push(p.title) - 1 : null;
    const items = p.items ? p.items.map((it) => entries.push(it) - 1) : [];
    const image = p.image && title === null ? entries.push("") - 1 : null;
    return { title, items, image };
  };
  const ls = slots(scene.left);
  const rs = slots(scene.right);
  const frames = revealFrames(entries, words, duration, fps);
  const cue = (s: ReturnType<typeof slots>): PanelCues => {
    const first = s.title ?? s.items[0] ?? s.image!;
    return { panel: frames[first], title: s.title === null ? null : frames[s.title], items: s.items.map((k) => frames[k]) };
  };
  const left = cue(ls);
  // The left panel is on screen from the start, so the scene never opens empty.
  return { left: { ...left, panel: 0 }, right: cue(rs) };
};
