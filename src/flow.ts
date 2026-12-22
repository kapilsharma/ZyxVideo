// Flow diagram layout and speech cues (ADR 16). Pure functions, unit-tested in
// tests/flow.test.ts. The Flow component draws what these return.
import { revealFrames } from "./cues";
import type { FlowScene } from "./schema";
import { tokenize, wordsMatch } from "./text";
import type { SceneWord } from "./timing";

// Drawing area (SVG viewBox units); scaled to fit the scene area.
export const FLOW_W = 1600;
export const FLOW_H = 620;

export type Box = { cx: number; cy: number; w: number; h: number };
export type Segment = { x1: number; y1: number; x2: number; y2: number; length: number };

// Grid positions: col defaults to the node's position in the list, row to 0. Empty rows
// and columns are dropped so a sparse grid still fills the area.
export const layoutNodes = (nodes: FlowScene["nodes"], W = FLOW_W, H = FLOW_H): Map<string, Box> => {
  const placed = nodes.map((n, i) => ({ id: n.id, col: n.col ?? i, row: n.row ?? 0 }));
  const cols = [...new Set(placed.map((p) => p.col))].sort((a, b) => a - b);
  const rows = [...new Set(placed.map((p) => p.row))].sort((a, b) => a - b);
  const cellW = W / cols.length;
  const cellH = H / rows.length;
  const w = Math.min(320, cellW * 0.66);
  const h = Math.min(170, cellH * 0.6);
  const out = new Map<string, Box>();
  for (const p of placed) {
    out.set(p.id, { cx: cellW * (cols.indexOf(p.col) + 0.5), cy: cellH * (rows.indexOf(p.row) + 0.5), w, h });
  }
  return out;
};

// Where the line from the box centre towards (tx, ty) leaves the box.
export const borderPoint = (b: Box, tx: number, ty: number): { x: number; y: number } => {
  const dx = tx - b.cx;
  const dy = ty - b.cy;
  if (dx === 0 && dy === 0) return { x: b.cx, y: b.cy };
  const scale = Math.min(dx === 0 ? Infinity : b.w / 2 / Math.abs(dx), dy === 0 ? Infinity : b.h / 2 / Math.abs(dy));
  return { x: b.cx + dx * scale, y: b.cy + dy * scale };
};

// Arrow from box a to box b: border to border, with a small gap at both ends.
export const edgeSegment = (a: Box, b: Box, gap = 14): Segment => {
  const p = borderPoint(a, b.cx, b.cy);
  const q = borderPoint(b, a.cx, a.cy);
  const len = Math.hypot(q.x - p.x, q.y - p.y);
  const ux = len === 0 ? 0 : (q.x - p.x) / len;
  const uy = len === 0 ? 0 : (q.y - p.y) / len;
  const g = Math.min(gap, len / 4);
  const s = { x1: p.x + ux * g, y1: p.y + uy * g, x2: q.x - ux * g, y2: q.y - uy * g };
  return { ...s, length: Math.hypot(s.x2 - s.x1, s.y2 - s.y1) };
};

// When each node and edge appears (frames relative to the scene).
// Nodes: when their label is spoken, in list order (same rule as bullets).
// Edges: once both ends are visible; if the edge has a label that is spoken later, then.
export const flowCues = (scene: FlowScene, words: SceneWord[], duration: number, fps: number) => {
  const nodeFrames = revealFrames(
    scene.nodes.map((n) => n.label),
    words,
    duration,
    fps,
  );
  const at = new Map(scene.nodes.map((n, i) => [n.id, nodeFrames[i]]));
  const settle = Math.round(fps * 0.25);
  const edgeFrames = scene.edges.map((e) => {
    const ready = Math.max(at.get(e.from) ?? 0, at.get(e.to) ?? 0) + settle;
    const keys = e.label ? tokenize(e.label).filter((t) => t.length >= 3) : [];
    const spoken = words.find((w) => w.fromFrame >= ready && tokenize(w.text).some((t) => keys.some((k) => wordsMatch(t, k))));
    return spoken ? spoken.fromFrame : ready;
  });
  return { nodeFrames, edgeFrames };
};

// Position of a travelling packet along a segment: 0..1, looping every `period` frames
// once the edge has been drawn. Returns null before that.
export const packetProgress = (frame: number, drawnAt: number, period: number, offset = 0): number | null => {
  if (frame < drawnAt) return null;
  return (((frame - drawnAt) / period + offset) % 1 + 1) % 1;
};
