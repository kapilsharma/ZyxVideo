// How content fits the frame, and warnings when it would be too small to read (ADR 25).
// Pure, unit-tested in tests/fit.test.ts. The portrait frame is 1080 px wide, so long code
// lines, wide tables and many chart columns shrink; validate and render name the scene.
import { CAPTION_BAND, type Layout } from "./format";
import type { CodeScene, ScenesFile } from "./schema";
import { TABLE_MIN_FONT, tableFontSize } from "./table";

// Monospace glyph width relative to the font size.
export const CODE_CHAR = 0.6;
// Horizontal padding of the code panel (48 px each side).
const CODE_PANEL_PAD = 96;
// Below this many px (on the full-size frame) text is hard to read on a phone.
export const MIN_READABLE_PX = 30;
// A portrait 3D chart gets cramped beyond this many categories.
export const PORTRAIT_MAX_3D_CATEGORIES = 5;

const codeLines = (code: string) => code.replace(/\s+$/, "").split("\n");
// Line-number gutter in characters.
export const codeGutter = (code: string) => String(codeLines(code).length).length + 2;

// Code font: shrinks for long or many lines, never above 46 px.
export const codeFontSize = (scene: Pick<CodeScene, "code" | "heading">, l: Layout): number => {
  const lines = codeLines(scene.code);
  const panelMaxWidth = l.width - l.padding * 2;
  const longest = Math.max(...lines.map((x) => x.length)) + codeGutter(scene.code);
  const availableHeight = l.height - l.safeTop - l.safeBottom - CAPTION_BAND - l.padding * 1.2 - (scene.heading ? 150 : 0);
  return Math.floor(
    Math.min(46, (panelMaxWidth - CODE_PANEL_PAD) / (longest * CODE_CHAR), (availableHeight - 96) / (lines.length * 1.5)),
  );
};

// Longest code line (without the gutter) that still shows at MIN_READABLE_PX.
export const maxReadableCodeLine = (code: string, l: Layout): number =>
  Math.floor((l.width - l.padding * 2 - CODE_PANEL_PAD) / (MIN_READABLE_PX * CODE_CHAR)) - codeGutter(code);

// One warning per scene whose text would be too small in this format.
export const readabilityWarnings = (spec: ScenesFile, l: Layout): string[] => {
  const out: string[] = [];
  for (const s of spec.scenes) {
    if (s.type === "code") {
      const size = codeFontSize(s, l);
      if (size < MIN_READABLE_PX) {
        const longest = Math.max(...codeLines(s.code).map((x) => x.length));
        out.push(
          `scene "${s.id}" (code): shown at ${size} px in ${l.format}, hard to read. ` +
            `Longest line is ${longest} characters; keep lines to ${maxReadableCodeLine(s.code, l)} or fewer (or use fewer lines).`,
        );
      }
    } else if (s.type === "table") {
      const size = tableFontSize(s, l.width - l.padding * 2, l.tableHeight, l.tableLines);
      if (size < MIN_READABLE_PX) {
        out.push(
          `scene "${s.id}" (table): text at ${size === TABLE_MIN_FONT ? "the minimum " : ""}${size} px in ${l.format}. ` +
            `Shorten the longest cell or use fewer columns or rows.`,
        );
      }
    } else if (s.type === "chart3d" && l.format === "portrait" && s.categories.length > PORTRAIT_MAX_3D_CATEGORIES) {
      out.push(
        `scene "${s.id}" (chart3d): ${s.categories.length} categories are cramped in portrait; ` +
          `${PORTRAIT_MAX_3D_CATEGORIES} or fewer read well (or use a 2D chart).`,
      );
    }
  }
  return out;
};
