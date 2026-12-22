// Lays scenes on the timeline.
// STEP 3 PLACEHOLDER: every scene is a fixed length. Step 4 replaces this with
// timing derived from words.json (ADR 3); nothing else should compute durations.
import type { Scene, ScenesFile } from "./schema";

const PLACEHOLDER_SCENE_SECONDS = 4;

export type TimedScene = {
  scene: Scene;
  from: number; // first frame
  durationInFrames: number;
};

export type Timeline = {
  scenes: TimedScene[];
  durationInFrames: number;
};

export const buildTimeline = (spec: ScenesFile): Timeline => {
  const perScene = Math.round(PLACEHOLDER_SCENE_SECONDS * spec.fps);
  let from = 0;
  const scenes = spec.scenes.map((scene) => {
    const timed = { scene, from, durationInFrames: perScene };
    from += perScene;
    return timed;
  });
  return { scenes, durationInFrames: Math.max(from, 1) };
};
