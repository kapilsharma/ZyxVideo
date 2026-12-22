// Shared look for all scenes. Sizes are for a 1920x1080 canvas;
// the 720p draft scales the whole frame, so do not branch on resolution.
export const theme = {
  background: "#0f172a",
  surface: "#1e293b",
  text: "#f8fafc",
  muted: "#94a3b8",
  accent: "#38bdf8",
  fontFamily: '"Segoe UI", "Helvetica Neue", Arial, sans-serif',
  monoFamily: '"Cascadia Code", Consolas, "Courier New", monospace',
  padding: 120,
  // Height reserved at the bottom of the frame for captions; scenes lay out above it.
  captionBand: 200,
} as const;
