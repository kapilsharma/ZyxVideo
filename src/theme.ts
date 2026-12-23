// Shared look for all scenes: every colour and font (issue #3). Components read the theme
// through useTheme() (src/scenes/useTheme.ts), never hex codes of their own, so a project
// can change colours in one place. Sizes depend on the output format and live in
// src/format.ts (useLayout).
import type { Chart3dScene, ChartScene, FlowNode, FlowNodeKind, SplitPanel, ThemePreset, ThemeSettings } from "./schema";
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
  // Captions are always light text on a dark box, whatever the theme, like subtitles.
  captionBackground: string;
  captionText: string;
  // Words not yet spoken.
  captionMuted: string;
  // The word being spoken.
  captionActive: string;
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
  captionText: "#f8fafc",
  captionMuted: "#94a3b8",
  captionActive: "#38bdf8",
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

// Light slate background with darker, saturated accents so they read on white.
export const lightTheme: Theme = {
  background: "#f1f5f9",
  surface: "#ffffff",
  text: "#0f172a",
  muted: "#64748b",
  textSoft: "#334155",
  accent: "#0284c7",
  grid: "#cbd5e1",
  lineNumber: "#94a3b8",
  captionBackground: "rgba(15, 23, 42, 0.82)",
  captionText: "#f8fafc",
  captionMuted: "#cbd5e1",
  captionActive: "#38bdf8",
  shadow: "rgba(15, 23, 42, 0.12)",
  good: "#16a34a",
  bad: "#dc2626",
  palette: ["#0284c7", "#9333ea", "#16a34a", "#d97706"],
  flowKinds: { service: "#0284c7", queue: "#9333ea", database: "#16a34a", client: "#d97706", external: "#64748b" },
  code: {
    plain: "#1e293b",
    keyword: "#7c3aed",
    string: "#15803d",
    comment: "#64748b",
    number: "#c2410c",
    function: "#0369a1",
    type: "#a16207",
    punct: "#475569",
  },
  fontFamily: darkTheme.fontFamily,
  monoFamily: darkTheme.monoFamily,
};

export const themePresetsByName: Record<ThemePreset, Theme> = { dark: darkTheme, light: lightTheme };

// The theme a project asked for: its preset, then its own colours (ADR 27).
// Colours that follow from an overridden one move with it: accent also colours service
// boxes, the spoken caption word and (without an own palette) the first chart row;
// muted also colours external boxes.
export const resolveTheme = (settings?: ThemeSettings): Theme => {
  const base = themePresetsByName[settings?.preset ?? "dark"];
  const c = settings?.colors ?? {};
  const accent = c.accent ?? base.accent;
  const muted = c.muted ?? base.muted;
  return {
    ...base,
    ...c,
    accent,
    muted,
    captionActive: c.accent ?? base.captionActive,
    palette: settings?.palette ?? (c.accent ? [c.accent, ...base.palette.slice(1)] : base.palette),
    flowKinds: { ...base.flowKinds, service: accent, external: muted },
  };
};

// WCAG contrast ratio of two #rrggbb colours: 1 (same) to 21 (black on white).
export const contrastRatio = (a: string, b: string): number => {
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const ch = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * ch(n >> 16) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// Warnings for colour pairs too close to read (WCAG: 4.5 for text, 3 for large text and shapes).
export const themeWarnings = (t: Theme): string[] => {
  const checks: [string, string, string, string, number][] = [
    ["text", t.text, "background", t.background, 4.5],
    ["text", t.text, "surface", t.surface, 4.5],
    ["muted", t.muted, "background", t.background, 3],
    ["accent", t.accent, "background", t.background, 3],
    ["good", t.good, "background", t.background, 3],
    ["bad", t.bad, "background", t.background, 3],
  ];
  return checks
    .filter(([, a, , b, min]) => contrastRatio(a, b) < min)
    .map(([an, a, bn, b, min]) => `theme: ${an} ${a} on ${bn} ${b} is hard to read (contrast ${contrastRatio(a, b).toFixed(1)}, needs ${min})`);
};

// Per-item colours (issue #3 step 3): an item's own colour wins over the theme's.
export const seriesColor = (t: Theme, series: Chart3dScene["series"][number], i: number): string =>
  series.color ?? t.palette[i % t.palette.length];
export const chartColor = (t: Theme, scene: Pick<ChartScene, "color">, point?: { color?: string }): string =>
  point?.color ?? scene.color ?? t.accent;
export const nodeColor = (t: Theme, node: Pick<FlowNode, "kind" | "color">): string => node.color ?? t.flowKinds[node.kind];
export const panelColor = (t: Theme, panel: Pick<SplitPanel, "tone" | "color">): string =>
  panel.color ?? { neutral: t.accent, good: t.good, bad: t.bad }[panel.tone];
