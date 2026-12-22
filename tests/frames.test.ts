// Partial render ranges (ADR 20).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { sceneFrameRange } from "../src/frames";
import type { Timeline } from "../src/timing";

const scene = (id: string, from: number, durationInFrames: number) => ({
  id, from, durationInFrames, words: [], narrationMs: { start: 0, end: 0 }, matchRatio: 1,
});
const timeline: Timeline = {
  scenes: [scene("s1", 0, 100), scene("s2", 100, 50), scene("s3", 150, 80)],
  captions: [],
  durationInFrames: 230,
  warnings: [],
};

describe("sceneFrameRange", () => {
  test("one scene: its own frames, inclusive", () => {
    assert.deepEqual(sceneFrameRange(timeline, ["s2"]), { first: 100, last: 149 });
  });

  test("first and last scene", () => {
    assert.deepEqual(sceneFrameRange(timeline, ["s1"]), { first: 0, last: 99 });
    assert.deepEqual(sceneFrameRange(timeline, ["s3"]), { first: 150, last: 229 });
  });

  test("several scenes: spans from the first to the last, in any order", () => {
    assert.deepEqual(sceneFrameRange(timeline, ["s3", "s1"]), { first: 0, last: 229 });
  });

  test("an unknown id fails and lists the valid ones", () => {
    assert.throws(() => sceneFrameRange(timeline, ["s9"]), /no scene "s9". Scenes: s1, s2, s3/);
  });

  test("no ids fails", () => {
    assert.throws(() => sceneFrameRange(timeline, []));
  });

  test("never runs past the end of the video", () => {
    const t = { ...timeline, durationInFrames: 200 };
    assert.equal(sceneFrameRange(t, ["s3"]).last, 199);
  });
});
