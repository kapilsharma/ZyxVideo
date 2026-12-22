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

// Font size that fits the longest cell into its column (px on the 1920-wide canvas).
export const tableFontSize = (scene: TableScene, tableWidth = 1680): number => {
  const colWidth = tableWidth / scene.columns.length;
  const longest = Math.max(...[scene.columns, ...scene.rows].flat().map((c) => c.length), 1);
  const byWidth = (colWidth - 48) / (longest * 0.55);
  const byRows = 640 / ((scene.rows.length + 1) * 1.9);
  return Math.floor(Math.max(26, Math.min(48, byWidth, byRows)));
};
