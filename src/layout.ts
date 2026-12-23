// Scene area around the caption band (ADR 14) and the safe areas of portrait video (ADR 25).
// Pure, unit-tested in tests/layout.test.ts.
import type { CSSProperties } from "react";
import { captionBand, layoutFor, type Layout } from "./format";
import type { CaptionSettings } from "./schema";

// Style for the box that holds all scenes. The band reserved for captions scales with the
// font size (200 px at the default 52 px). height must be "auto": Remotion's AbsoluteFill
// sets height 100%, which silently overrides a top/bottom inset (bug fixed 2026-12-22).
export const sceneAreaStyle = (c: CaptionSettings, l: Layout = layoutFor("landscape")): CSSProperties => {
  const band = c.enabled ? captionBand(c.fontSize) : 0;
  const top = l.safeTop + (c.position === "top" ? band : 0);
  const bottom = l.safeBottom + (c.position === "bottom" ? band : 0);
  if (top === 0 && bottom === 0) return {};
  return { ...(top ? { top } : {}), ...(bottom ? { bottom } : {}), height: "auto" };
};
