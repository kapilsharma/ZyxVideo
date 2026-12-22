// Scene area around the caption band (ADR 14). Pure, unit-tested in tests/layout.test.ts.
import type { CSSProperties } from "react";
import type { CaptionSettings } from "./schema";
import { theme } from "./theme";

// Style for the box that holds all scenes. The band reserved for captions scales with the
// font size (200 px at the default 52 px). height must be "auto": Remotion's AbsoluteFill
// sets height 100%, which silently overrides a top/bottom inset (bug fixed 2026-12-22).
export const sceneAreaStyle = (c: CaptionSettings): CSSProperties => {
  if (!c.enabled) return {};
  const band = Math.round(theme.captionBand * (c.fontSize / 52));
  return c.position === "top" ? { top: band, height: "auto" } : { bottom: band, height: "auto" };
};
