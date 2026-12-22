import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { BulletsScene } from "../schema";
import { theme } from "../theme";

// STEP 3: items reveal evenly across the scene. Step 4 will reveal each item
// when it is spoken (from words.json).
export const Bullets: React.FC<{ scene: BulletsScene; durationInFrames: number }> = ({
  scene,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lead = Math.round(fps * 0.5);
  const step = Math.max(1, (durationInFrames - lead * 2) / scene.items.length);

  return (
    <AbsoluteFill style={{ padding: theme.padding, justifyContent: "center" }}>
      <div style={{ fontSize: 88, fontWeight: 700, color: theme.text, marginBottom: 64 }}>
        {scene.heading}
      </div>
      {scene.items.map((item, i) => {
        const start = lead + i * step;
        const t = interpolate(frame, [start, start + fps * 0.4], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: 60,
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
