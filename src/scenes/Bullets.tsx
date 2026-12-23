import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { BulletsScene } from "../schema";
import { revealFrames } from "../cues";
import { useTheme } from "./useTheme";
import type { TimedScene } from "../timing";
import { SceneHeading } from "./SceneHeading";
import { useLayout } from "./useLayout";

export const Bullets: React.FC<{ scene: BulletsScene; timed: TimedScene }> = ({ scene, timed }) => {
  const theme = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const layout = useLayout();
  const reveals = revealFrames(scene.items, timed.words, timed.durationInFrames, fps);

  return (
    <AbsoluteFill style={{ padding: layout.padding, justifyContent: "center" }}>
      <SceneHeading text={scene.heading} marginBottom={56} />
      {scene.items.map((item, i) => {
        const t = interpolate(frame, [reveals[i], reveals[i] + fps * 0.35], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: layout.bulletSize,
              color: theme.text,
              marginBottom: 36,
              opacity: t,
              transform: `translateX(${(1 - t) * -40}px)`,
            }}
          >
            <span
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                background: theme.accent,
                marginRight: 36,
                flexShrink: 0,
              }}
            />
            {item}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
