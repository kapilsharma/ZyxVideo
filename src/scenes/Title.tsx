import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { TitleScene } from "../schema";
import { useTheme } from "./useTheme";
import { useLayout } from "./useLayout";

export const Title: React.FC<{ scene: TitleScene }> = ({ scene }) => {
  const theme = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const layout = useLayout();
  const enter = spring({ frame, fps, config: { damping: 200 } });
  const subtitleOpacity = interpolate(frame, [fps * 0.4, fps * 0.9], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        padding: layout.padding,
        textAlign: "center",
      }}
    >
      <div
        style={{
          fontSize: layout.titleSize,
          fontWeight: 700,
          lineHeight: 1.15,
          color: theme.text,
          opacity: enter,
          transform: `translateY(${(1 - enter) * 40}px)`,
        }}
      >
        {scene.text}
      </div>
      <div
        style={{
          width: 160 * enter,
          height: 8,
          borderRadius: 4,
          background: theme.accent,
          margin: "48px 0",
        }}
      />
      {scene.subtitle ? (
        <div style={{ fontSize: 52, color: theme.muted, opacity: subtitleOpacity }}>
          {scene.subtitle}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
