// Drawn 3D bar chart (ADR 22).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  barFaces,
  barGrowth,
  cameraAngle,
  drawOrder,
  label3d,
  labelledBars,
  project,
  seriesCues,
  type View,
} from "../src/chart3d";
import { scenesFileSchema, type Chart3dScene } from "../src/schema";
import type { SceneWord } from "../src/timing";

const view: View = { originX: 100, originY: 500, cellW: 100, rowD: 100, heightScale: 10, angle: 30, depthFactor: 0.5 };
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

describe("project", () => {
  test("the origin maps to (originX, originY)", () => {
    assert.deepEqual(project(view, 0, 0, 0), { x: 100, y: 500 });
  });

  test("x goes right and height goes up on screen", () => {
    assert.deepEqual(project(view, 50, 20, 0), { x: 150, y: 480 });
  });

  test("depth goes up and to the right at the camera angle, scaled by depthFactor", () => {
    const q = project(view, 0, 0, 100); // 100 deep * 0.5 = 50 px along 30 degrees
    assert.ok(near(q.x, 100 + 50 * Math.cos(Math.PI / 6)));
    assert.ok(near(q.y, 500 - 50 * Math.sin(Math.PI / 6)));
  });
});

describe("barFaces", () => {
  const f = barFaces(view, 0, 40, 0, 20, 60);

  test("front face is the rectangle at the front depth", () => {
    assert.deepEqual(f.front.map((p) => [p.x, p.y]), [[100, 500], [140, 500], [140, 440], [100, 440]]);
  });

  test("the side face joins the front's right edge to the back", () => {
    assert.deepEqual([f.side[0], f.side[3]], [f.front[1], f.front[2]]);
    assert.ok(f.side[1].x > f.front[1].x && f.side[1].y < f.front[1].y);
  });

  test("the top face sits at the bar's height", () => {
    assert.deepEqual([f.top[0], f.top[1]], [f.front[3], f.front[2]]);
  });
});

describe("drawOrder", () => {
  test("back rows first, left to right within a row", () => {
    assert.deepEqual(drawOrder(2, 3), [[1, 0], [1, 1], [1, 2], [0, 0], [0, 1], [0, 2]]);
  });
});

describe("cameraAngle", () => {
  test("fixed camera stays at 32 degrees", () => {
    assert.equal(cameraAngle("fixed", 0, 30), 32);
    assert.equal(cameraAngle("fixed", 999, 30), 32);
  });

  test("swing moves between 24 and 40 degrees over 8 seconds", () => {
    assert.ok(near(cameraAngle("swing", 0, 30), 32));
    assert.ok(near(cameraAngle("swing", 60, 30), 40)); // quarter period (2 s)
    assert.ok(near(cameraAngle("swing", 180, 30), 24)); // three quarters (6 s)
  });
});

describe("seriesCues and barGrowth", () => {
  const scene = (names: string[]): Chart3dScene => ({
    id: "c", type: "chart3d", narration: "x", categories: ["a", "b"], camera: "fixed",
    series: names.map((name) => ({ name, values: [1, 2] })),
  });
  const at = (spec: string): SceneWord[] =>
    spec.split(/\s+/).map((p) => {
      const [text, f] = p.split("@");
      return { text, fromFrame: Number(f), toFrame: Number(f) + 8 };
    });

  test("each row grows when its name is spoken, in any order", () => {
    assert.deepEqual(seriesCues(scene(["Consumers", "Backlog"]), at("the@0 backlog@100 then@150 consumers@185"), 270, 30), [181, 96]);
  });

  test("an unspoken row gets an evenly spaced slot in the first half", () => {
    const c = seriesCues(scene(["Alpha", "Beta"]), at("nothing@10"), 300, 30);
    assert.ok(c[0] < c[1] && c[1] < 150, `${c}`);
  });

  test("bars grow from 0 to 1 over 0.6 s, staggered 0.1 s per category", () => {
    assert.equal(barGrowth(100, 100, 0, 30), 0);
    assert.equal(barGrowth(118, 100, 0, 30), 1);
    assert.equal(barGrowth(103, 100, 1, 30), 0); // category 1 starts 3 frames later
    const mid = barGrowth(109, 100, 0, 30);
    assert.ok(mid > 0.5 && mid < 1, `${mid}`);
  });
});

describe("labels", () => {
  test("label3d keeps at most one decimal and uses k for thousands", () => {
    assert.deepEqual([14.2, 6, 0.8, 1200].map(label3d), ["14.2", "6", "0.8", "1.2k"]);
  });

  test("front row labelled except zeros; back rows only where clearly taller", () => {
    const show = labelledBars([[6, 6.2, 0], [0, 9.8, 6.5]], 2);
    assert.deepEqual(show, [[true, true, false], [false, true, true]]);
    // 6.5 vs a front 0 shows; 9.8 vs 6.2 + 2 shows; 0 never.
    assert.deepEqual(labelledBars([[6], [7]], 2), [[true], [false]]);
  });
});

describe("chart3d validation", () => {
  const file = (scene: object) => ({ title: "t", scenes: [{ id: "s", type: "chart3d", narration: "x", ...scene }] });
  const errors = (scene: object) => {
    const r = scenesFileSchema.safeParse(file(scene));
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };

  test("a valid chart parses with a fixed camera by default", () => {
    const r = scenesFileSchema.parse(file({ categories: ["a", "b"], series: [{ name: "S", values: [1, 2] }] }));
    assert.equal((r.scenes[0] as Chart3dScene).camera, "fixed");
  });

  test("each series needs one value per category, named in the error", () => {
    assert.ok(errors({ categories: ["a", "b", "c"], series: [{ name: "Load", values: [1, 2] }] }).some((m) => m.includes('series "Load" has 2 values, expected 3')));
  });

  test("limits: 2-12 categories, 1-4 series, no negative values", () => {
    assert.ok(errors({ categories: ["a"], series: [{ name: "S", values: [1] }] }).length > 0);
    assert.ok(errors({ categories: ["a", "b"], series: Array.from({ length: 5 }, (_, i) => ({ name: `S${i}`, values: [1, 2] })) }).length > 0);
    assert.ok(errors({ categories: ["a", "b"], series: [{ name: "S", values: [1, -2] }] }).length > 0);
  });
});
