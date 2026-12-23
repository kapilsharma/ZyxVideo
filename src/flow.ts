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
// and columns are dropped so a sparse grid still fills the area. transpose (portrait, ADR 25)
// swaps columns and rows, so a left-to-right flow runs top to bottom.
export const layoutNodes = (nodes: FlowScene["nodes"], W = FLOW_W, H = FLOW_H, transpose = false): Map<string, Box> => {
  const placed = nodes.map((n, i) => {
    const col = n.col ?? i;
    const row = n.row ?? 0;
    return transpose ? { id: n.id, col: row, row: col } : { id: n.id, col, row };
  });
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

// Straight arrow from box a to box b: border to border, with a small gap at both ends.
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

// A (possibly curved) arrow: quadratic Bézier from (x1,y1) to (x2,y2) with control (cx,cy).
export type Curve = { x1: number; y1: number; cx: number; cy: number; x2: number; y2: number; length: number };

// Default bend: arrows that have a partner in the opposite direction bow apart (0.25);
// others stay straight unless the scene sets `bend`.
export const edgeBends = (edges: FlowScene["edges"]): number[] =>
  edges.map((e) => e.bend ?? (edges.some((o) => o.from === e.to && o.to === e.from) ? 0.25 : 0));

export const bezierPoint = (c: Curve, t: number): { x: number; y: number } => {
  const u = 1 - t;
  return {
    x: u * u * c.x1 + 2 * u * t * c.cx + t * t * c.x2,
    y: u * u * c.y1 + 2 * u * t * c.cy + t * t * c.y2,
  };
};

// Arrow from box a to box b, bowed to the left of its direction by `bend` x its length
// (negative bends right). Ends leave the boxes towards the control point, with a gap.
export const edgeCurve = (a: Box, b: Box, bend = 0, gap = 14): Curve => {
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const dist = Math.hypot(dx, dy) || 1;
  // Normal pointing to the left of a->b (screen coordinates: y grows downwards).
  const nx = dy / dist;
  const ny = -dx / dist;
  const cx = (a.cx + b.cx) / 2 + nx * bend * dist;
  const cy = (a.cy + b.cy) / 2 + ny * bend * dist;
  const p = borderPoint(a, cx, cy);
  const q = borderPoint(b, cx, cy);
  const step = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const l = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    return { x: from.x + ((to.x - from.x) / l) * gap, y: from.y + ((to.y - from.y) / l) * gap };
  };
  const s = step(p, { x: cx, y: cy });
  const e = step(q, { x: cx, y: cy });
  const curve = { x1: s.x, y1: s.y, cx, cy, x2: e.x, y2: e.y, length: 0 };
  // Length by sampling (good to well under 1% for these gentle curves).
  let len = 0;
  let prev = bezierPoint(curve, 0);
  for (let i = 1; i <= 32; i++) {
    const pt = bezierPoint(curve, i / 32);
    len += Math.hypot(pt.x - prev.x, pt.y - prev.y);
    prev = pt;
  }
  return { ...curve, length: len };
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

// Path highlights: when each one starts (frame) and which edges it lights up (indices).
// A highlight starts at the first spoken word matching its cue, after every edge on its path
// is drawn; if the cue is never heard it starts 60% of the way through the time left. Each
// highlight lasts until the next one starts (or the scene ends).
export type HighlightCue = { start: number; edges: number[]; nodes: string[] };

export const highlightCues = (scene: FlowScene, words: SceneWord[], edgeFrames: number[], duration: number, fps: number): HighlightCue[] => {
  let after = 0;
  return scene.highlights.map((h) => {
    const edges: number[] = [];
    for (let n = 1; n < h.path.length; n++) {
      // Prefer the arrow in the path's direction; a two-way pair has one each way.
      const [a, b] = [h.path[n - 1], h.path[n]];
      let k = scene.edges.findIndex((e) => e.from === a && e.to === b);
      if (k < 0) k = scene.edges.findIndex((e) => e.from === b && e.to === a);
      if (k >= 0) edges.push(k);
    }
    const ready = Math.max(after, ...edges.map((k) => edgeFrames[k] + Math.round(fps * 0.45)));
    const keys = tokenize(h.cue).filter((t) => t.length >= 3);
    const spoken = words.find((w) => w.fromFrame >= ready && tokenize(w.text).some((t) => keys.some((k) => wordsMatch(t, k))));
    const start = spoken ? spoken.fromFrame : Math.round(ready + (duration - ready) * 0.6);
    after = start + 1;
    return { start, edges, nodes: h.path };
  });
};

// The highlight active at `frame`, if any.
export const activeHighlight = (cues: HighlightCue[], frame: number): HighlightCue | null =>
  [...cues].reverse().find((c) => frame >= c.start) ?? null;
