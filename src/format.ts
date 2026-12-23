// Output format: landscape (1920x1080) or portrait (1080x1920, for Shorts, Reels and
// LinkedIn), ADR 25. Pure, unit-tested in tests/format.test.ts. Scenes read their sizes
// from layoutFor() (via useLayout) instead of hardcoding a 1920x1080 canvas.
//
// Sizes are in px on the full-size canvas; the draft render scales the whole frame, so
// branch on format (the shape), never on resolution.
import type { VideoFormat } from "./schema";

export type Size = { w: number; h: number };

export type Layout = {
  format: VideoFormat;
  width: number;
  height: number;
  // Side padding of the scenes.
  padding: number;
  // Kept clear of content and captions: platform buttons and titles cover these edges on
  // mobile (top bar; channel name, description and buttons at the bottom). 0 in landscape.
  safeTop: number;
  safeBottom: number;
  // Font sizes.
  titleSize: number;
  headingSize: number;
  bulletSize: number;
  // SVG drawing areas (viewBox), scaled to fit the scene area.
  chart: Size;
  chart3d: Size;
  flow: Size;
  // Flow diagrams run top to bottom: the grid's columns become rows.
  flowTranspose: boolean;
  // Height a table may fill (its font shrinks for many rows), and lines a cell may wrap to.
  tableHeight: number;
  tableLines: number;
  // Most x-axis labels a 2D chart shows before it thins them out.
  chartLabels: number;
  // Side-by-side panels (split) stack top and bottom.
  stackPanels: boolean;
  // Caption box: widest it may get, and its gap to the frame edge it sits on.
  captionMaxWidth: number;
  captionGapBottom: number;
  captionGapTop: number;
};

const LANDSCAPE: Layout = {
  format: "landscape",
  width: 1920,
  height: 1080,
  padding: 120,
  safeTop: 0,
  safeBottom: 0,
  titleSize: 112,
  headingSize: 76,
  bulletSize: 60,
  chart: { w: 1600, h: 600 },
  chart3d: { w: 1600, h: 640 },
  flow: { w: 1600, h: 620 },
  flowTranspose: false,
  tableHeight: 640,
  tableLines: 1,
  chartLabels: 12,
  stackPanels: false,
  captionMaxWidth: 1600,
  captionGapBottom: 60,
  captionGapTop: 48,
};

const PORTRAIT: Layout = {
  format: "portrait",
  width: 1080,
  height: 1920,
  padding: 72,
  // YouTube Shorts / Reels cover roughly the top 8% and the bottom 15% with their own UI.
  safeTop: 160,
  safeBottom: 300,
  titleSize: 96,
  headingSize: 68,
  bulletSize: 56,
  chart: { w: 900, h: 1000 },
  chart3d: { w: 960, h: 900 },
  flow: { w: 900, h: 1100 },
  flowTranspose: true,
  tableHeight: 1000,
  tableLines: 2,
  chartLabels: 6,
  stackPanels: true,
  captionMaxWidth: 984,
  captionGapBottom: 300 + 60,
  captionGapTop: 160 + 48,
};

// Anything but "portrait" (including a missing value in an old props file) is landscape.
export const layoutFor = (format: VideoFormat | undefined): Layout => (format === "portrait" ? PORTRAIT : LANDSCAPE);

export const frameSize = (format: VideoFormat | undefined) => {
  const l = layoutFor(format);
  return { width: l.width, height: l.height };
};

// Height reserved for captions on their edge of the frame: scales with the font size
// (200 px at the default 52 px), ADR 14.
export const CAPTION_BAND = 200;
export const captionBand = (fontSize: number) => Math.round(CAPTION_BAND * (fontSize / 52));

// Space left for scene content: frame minus safe areas and the caption band (if captions are on).
export const sceneAreaHeight = (l: Layout, captions: { enabled: boolean; fontSize: number }) =>
  l.height - l.safeTop - l.safeBottom - (captions.enabled ? captionBand(captions.fontSize) : 0);

// Average glyph width of the caption font relative to its size (Segoe UI semibold, mixed text).
const CAPTION_CHAR = 0.55;
// Horizontal padding inside the caption box (32 px each side).
const CAPTION_BOX_PAD = 64;

// Longest caption line in characters: the setting, but never more than fits in one line of
// the caption box, so a caption never wraps into a second line (portrait is narrower).
export const captionLineChars = (maxChars: number, fontSize: number, l: Layout): number =>
  Math.max(8, Math.min(maxChars, Math.floor((l.captionMaxWidth - CAPTION_BOX_PAD) / (fontSize * CAPTION_CHAR))));

// Output file suffix: portrait videos get "-portrait" so both shapes can sit side by side.
export const formatSuffix = (format: VideoFormat | undefined) => (format === "portrait" ? "-portrait" : "");
