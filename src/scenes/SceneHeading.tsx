import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { useTheme } from "./useTheme";
import { useLayout } from "./useLayout";

// Shared heading for content scenes (bullets, code, image, chart).
export const SceneHeading: React.FC<{ text: string; marginBottom?: number }> = ({ text, marginBottom = 48 }) => {
  const theme = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const layout = useLayout();
  const t = interpolate(frame, [0, fps * 0.4], [0, 1], { extrapolateRight: "clamp" });
  return (
    <div style={{ fontSize: layout.headingSize, fontWeight: 700, color: theme.text, marginBottom, opacity: t }}>{text}</div>
  );
};
