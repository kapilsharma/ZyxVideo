// Shared look for all scenes: colours and fonts. Sizes (padding, font sizes, drawing areas)
// depend on the output format and live in src/format.ts (use the useLayout hook).
export const theme = {
  background: "#0f172a",
  surface: "#1e293b",
  text: "#f8fafc",
  muted: "#94a3b8",
  accent: "#38bdf8",
  fontFamily: '"Segoe UI", "Helvetica Neue", Arial, sans-serif',
  monoFamily: '"Cascadia Code", Consolas, "Courier New", monospace',
} as const;
