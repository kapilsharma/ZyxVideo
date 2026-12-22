// Frame ranges for partial renders (ADR 20). Pure, unit-tested in tests/frames.test.ts.
import type { Timeline } from "./timing";

// Inclusive frame range covering the given scenes (one id, or several; the range spans from
// the first to the last of them). Throws with the list of valid ids if one is unknown.
export const sceneFrameRange = (timeline: Timeline, ids: string[]): { first: number; last: number } => {
  if (ids.length === 0) throw new Error("no scene id given");
  const index = ids.map((id) => {
    const i = timeline.scenes.findIndex((s) => s.id === id);
    if (i < 0) throw new Error(`no scene "${id}". Scenes: ${timeline.scenes.map((s) => s.id).join(", ")}`);
    return i;
  });
  const a = timeline.scenes[Math.min(...index)];
  const b = timeline.scenes[Math.max(...index)];
  return { first: a.from, last: Math.min(timeline.durationInFrames, b.from + b.durationInFrames) - 1 };
};
