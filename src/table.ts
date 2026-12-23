// Comparison table helpers (ADR 17). Pure, unit-tested in tests/table.test.ts.
import { revealFrames } from "./cues";
import type { TableScene } from "./schema";
import type { SceneWord } from "./timing";

export type CellTone = "yes" | "no" | "plain";

// ✓/✔ and ✗/✘ (alone, ignoring spaces) are shown as coloured marks.
export const cellTone = (text: string): CellTone => {
  const t = text.trim();
  if (t === "✓" || t === "✔") return "yes";
  if (t === "✗" || t === "✘") return "no";
  return "plain";
};

// Frame (relative to the scene) at which each row appears: when its first cell is spoken,
// in order (the bullet rule).
export const tableRowFrames = (scene: TableScene, words: SceneWord[], duration: number, fps: number): number[] =>
  revealFrames(
    scene.rows.map((r) => r[0] ?? ""),
    words,
    duration,
    fps,
  );

// Smallest font a table uses; below MIN_READABLE_PX (src/fit.ts) validate warns.
export const TABLE_MIN_FONT = 26;

// Characters a cell needs on one line when it may wrap to maxLines lines: its longest word,
// or its length split evenly over the lines, whichever is more.
export const cellWidthChars = (text: string, maxLines = 1): number => {
  if (maxLines <= 1) return text.length;
  const longestWord = Math.max(0, ...text.split(/\s+/).map((w) => w.length));
  return Math.max(longestWord, Math.ceil(text.length / maxLines));
};

// Font size that fits the longest cell into its column and all rows into tableHeight
// (px; defaults are the landscape canvas). Portrait passes its own size and lets cells wrap
// to 2 lines (ADR 25); each row then needs room for the extra line.
export const tableFontSize = (scene: TableScene, tableWidth = 1680, tableHeight = 640, maxLines = 1): number => {
  const colWidth = tableWidth / scene.columns.length;
  const longest = Math.max(...[scene.columns, ...scene.rows].flat().map((c) => cellWidthChars(c, maxLines)), 1);
  const byWidth = (colWidth - 48) / (longest * 0.55);
  const byRows = tableHeight / ((scene.rows.length + 1) * (1.9 + 1.25 * (maxLines - 1)));
  return Math.floor(Math.max(TABLE_MIN_FONT, Math.min(48, byWidth, byRows)));
};
