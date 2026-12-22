// Scene transitions (ADR 15).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scenesFileSchema } from "../src/schema";
import { overlapFrames, transitionState } from "../src/transitions";

describe("overlapFrames", () => {
  test("uses the requested length when both scenes are long enough", () => {
    assert.equal(overlapFrames(12, 300, 300), 12);
  });

  test("never more than a third of either scene", () => {
    assert.equal(overlapFrames(12, 30, 300), 10);
    assert.equal(overlapFrames(12, 300, 21), 7);
  });

  test("never negative", () => {
    assert.equal(overlapFrames(12, 0, 300), 0);
  });
});

describe("transitionState", () => {
  const D = 100; // scene length
  const T = 12; // transition length

  test("a scene with no transitions is fully visible throughout", () => {
    for (const f of [0, 50, 99]) assert.deepEqual(transitionState(f, D, "none", 0, "none", 0), { opacity: 1, translateX: 0 });
  });

  test("fade in: invisible at its first frame, fully visible after T frames", () => {
    assert.equal(transitionState(0, D, "fade", T, "none", 0).opacity, 0);
    assert.equal(transitionState(T, D, "fade", T, "none", 0).opacity, 1);
    const mid = transitionState(T / 2, D, "fade", T, "none", 0).opacity;
    assert.ok(mid > 0.3 && mid < 0.7, `mid ${mid}`);
  });

  test("fade out happens after the scene's own length, during the overlap", () => {
    assert.equal(transitionState(D - 1, D, "none", 0, "fade", T).opacity, 1);
    assert.equal(transitionState(D, D, "none", 0, "fade", T).opacity, 1);
    assert.ok(transitionState(D + T - 1, D, "none", 0, "fade", T).opacity < 0.05);
  });

  test("outgoing and incoming opacities cross over during the overlap", () => {
    for (let k = 0; k <= T; k++) {
      const outgoing = transitionState(D + k, D, "none", 0, "fade", T).opacity;
      const incoming = transitionState(k, D, "fade", T, "none", 0).opacity;
      assert.ok(Math.abs(outgoing + incoming - 1) < 1e-9, `k=${k}`);
    }
  });

  test("slide in starts offset to the right and ends in place", () => {
    assert.ok(transitionState(0, D, "slide", T, "none", 0).translateX > 0);
    assert.equal(transitionState(T, D, "slide", T, "none", 0).translateX, 0);
  });

  test("slide out moves left during the overlap", () => {
    assert.equal(transitionState(D, D, "none", 0, "slide", T).translateX, 0);
    assert.ok(transitionState(D + T - 1, D, "none", 0, "slide", T).translateX < 0);
  });

  test('"none" means no effect even if a length is given', () => {
    assert.deepEqual(transitionState(0, D, "none", T, "none", T), { opacity: 1, translateX: 0 });
    assert.deepEqual(transitionState(D + 5, D, "none", T, "none", T), { opacity: 1, translateX: 0 });
  });

  test("fade never moves the scene", () => {
    for (const f of [0, 5, D + 5]) assert.equal(transitionState(f, D, "fade", T, "fade", T).translateX, 0);
  });

  test("the middle of a scene is untouched by its transitions", () => {
    assert.deepEqual(transitionState(50, D, "slide", T, "slide", T), { opacity: 1, translateX: 0 });
  });
});

describe("schema", () => {
  const base = { title: "t", scenes: [{ id: "a", type: "title", text: "x", narration: "y" }] };

  test("no transition by default (hard cuts)", () => {
    assert.deepEqual(scenesFileSchema.parse(base).transition, { type: "none", durationMs: 400 });
  });

  test("a file-level transition fills in defaults", () => {
    assert.deepEqual(scenesFileSchema.parse({ ...base, transition: {} }).transition, { type: "fade", durationMs: 400 });
  });

  test("a scene can override how it enters", () => {
    const parsed = scenesFileSchema.parse({ ...base, scenes: [{ ...base.scenes[0], transition: "slide" }] });
    assert.equal(parsed.scenes[0].transition, "slide");
  });

  test("unknown transition types are rejected", () => {
    assert.equal(scenesFileSchema.safeParse({ ...base, transition: { type: "wipe" } }).success, false);
  });
});
