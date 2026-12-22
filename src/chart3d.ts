// Drawn 3D bar chart geometry and cues (ADR 22). Pure, unit-tested in tests/chart3d.test.ts.
//
// World: x = category (left to right), z = series row (front = 0, going back), y = value (up).
// Screen: an oblique projection. Depth goes up and to the right at `angle` degrees, so each
// bar shows its front face, its right side and its top.
import type { Chart3dScene } from "./schema";
import { tokenize, wordsMatch } from "./text";
import type { SceneWord } from "./timing";

export type Pt = { x: number; y: number };

export type View = {
  originX: number; // screen position of world (0, 0, 0): front-left corner of the floor
  originY: number;
  cellW: number; // width per category
  rowD: number; // depth per series row (world units = px at depth 0)
  heightScale: number; // px per value unit
  angle: number; // degrees; depth direction (0 = flat to the right, 90 = straight up)
  depthFactor: number; // how much of rowD shows on screen (0.5 = classic cabinet look)
};

export const project = (v: View, x: number, y: number, z: number): Pt => {
  const a = (v.angle * Math.PI) / 180;
  const d = z * v.depthFactor;
  return { x: v.originX + x + d * Math.cos(a), y: v.originY - y - d * Math.sin(a) };
};

export type BarFaces = { front: Pt[]; side: Pt[]; top: Pt[] };

// The three visible faces of a box spanning x0..x1, z0..z1, from the floor to height h (px).
export const barFaces = (v: View, x0: number, x1: number, z0: number, z1: number, h: number): BarFaces => {
  const p = (x: number, y: number, z: number) => project(v, x, y, z);
  return {
    front: [p(x0, 0, z0), p(x1, 0, z0), p(x1, h, z0), p(x0, h, z0)],
    side: [p(x1, 0, z0), p(x1, 0, z1), p(x1, h, z1), p(x1, h, z0)],
    top: [p(x0, h, z0), p(x1, h, z0), p(x1, h, z1), p(x0, h, z1)],
  };
};

// Painter's order: back rows first; within a row left to right (a bar's right side is covered
// by the bar to its right, which is nearer the viewer). Returns [series, category] pairs.
export const drawOrder = (series: number, categories: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let s = series - 1; s >= 0; s--) for (let c = 0; c < categories; c++) out.push([s, c]);
  return out;
};

// Camera angle at a frame: fixed at 32 degrees, or swinging 24..40 degrees over 8 s.
export const cameraAngle = (camera: Chart3dScene["camera"], frame: number, fps: number): number =>
  camera === "swing" ? 32 + 8 * Math.sin((2 * Math.PI * frame) / (fps * 8)) : 32;

// Frame at which each series row starts growing: when its name is first spoken (rows are
// independent, so they may grow in any order). A row whose name is never spoken grows at its
// evenly spaced slot in the first half of the scene.
export const seriesCues = (scene: Chart3dScene, words: SceneWord[], duration: number, fps: number): number[] => {
  const lead = Math.round(fps * 0.3);
  return scene.series.map((sr, i) => {
    const keys = tokenize(sr.name).filter((t) => t.length >= 3);
    const hit = words.find((w) => tokenize(w.text).some((t) => keys.some((k) => wordsMatch(t, k))));
    if (hit) return Math.max(0, hit.fromFrame - 4);
    return Math.round(lead + ((duration / 2 - lead) * i) / Math.max(1, scene.series.length));
  });
};

// Growth (0..1) of one bar: rows grow from their cue, bars within a row staggered left to right.
export const barGrowth = (frame: number, rowCue: number, category: number, fps: number): number => {
  const start = rowCue + category * Math.round(fps * 0.1);
  const t = Math.min(1, Math.max(0, (frame - start) / Math.round(fps * 0.6)));
  return 1 - (1 - t) ** 3; // ease out
};

// Value label text: one decimal at most ("14.2", "6"), thousands as k.
export const label3d = (v: number): string => (Math.abs(v) >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${+v.toFixed(1)}`);

// Which bars get a value label: never for 0; the front row always; a row further back only
// where its bar rises clearly (`clearance` value units) above every bar in front of it in the
// same category, so labels do not collide or hide behind nearer bars.
export const labelledBars = (values: number[][], clearance: number): boolean[][] =>
  values.map((row, s) =>
    row.map((v, c) => {
      if (v <= 0) return false;
      if (s === 0) return true;
      const inFront = Math.max(...values.slice(0, s).map((r) => r[c] ?? 0));
      return v >= inFront + clearance;
    }),
  );
