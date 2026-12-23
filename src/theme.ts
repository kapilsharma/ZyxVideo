// Shared look for all scenes: every colour and font (issue #3). Components read the theme
// through useTheme() (src/scenes/useTheme.ts), never hex codes of their own, so a project
// can change colours in one place. Sizes depend on the output format and live in
// src/format.ts (useLayout).
import type { FlowNodeKind } from "./schema";
import type { TokenKind } from "./scenes/highlight";

export type Theme = {
  background: string;
  // Panels, code boxes, flow boxes.
  surface: string;
  text: string;
  // Secondary text: sublabels, axis labels, arrows.
  muted: string;
  // Body text in table cells (between text and muted).
  textSoft: string;
  accent: string;
  // Chart grid lines.
  grid: string;
  // Code line numbers.
  lineNumber: string;
  captionBackground: string;
  shadow: string;
  // ✓ cells, "good" split panels.
  good: string;
  // ✗ cells, "bad" split panels.
  bad: string;
  // 3D chart rows, front first; repeats when there are more rows.
  palette: string[];
  // Flow box outline per kind.
  flowKinds: Record<FlowNodeKind, string>;
  // Code highlighting per token kind.
  code: Record<TokenKind, string>;
  fontFamily: string;
  monoFamily: string;
};

// The original look (dark slate, sky-blue accent).
export const darkTheme: Theme = {
  background: "#0f172a",
  surface: "#1e293b",
  text: "#f8fafc",
  muted: "#94a3b8",
  textSoft: "#cbd5e1",
  accent: "#38bdf8",
  grid: "#334155",
  lineNumber: "#475569",
  captionBackground: "rgba(2, 6, 23, 0.78)",
  shadow: "rgba(0,0,0,0.35)",
  good: "#86efac",
  bad: "#f87171",
  palette: ["#38bdf8", "#c084fc", "#86efac", "#fde68a"],
  flowKinds: { service: "#38bdf8", queue: "#c084fc", database: "#86efac", client: "#fde68a", external: "#94a3b8" },
  code: {
    plain: "#e2e8f0",
    keyword: "#c084fc",
    string: "#86efac",
    comment: "#64748b",
    number: "#fdba74",
    function: "#7dd3fc",
    type: "#fde68a",
    punct: "#94a3b8",
  },
  fontFamily: '"Segoe UI", "Helvetica Neue", Arial, sans-serif',
  monoFamily: '"Cascadia Code", Consolas, "Courier New", monospace',
};

// "#38bdf8", 0.1 -> "rgba(56, 189, 248, 0.1)": a see-through version of a theme colour.
export const withAlpha = (hex: string, alpha: number): string => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};
