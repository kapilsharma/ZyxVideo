// Test-only composition for the visual checks (ADR 21): frame i shows the real video frozen
// at checkFrames[i], so one render pass produces one PNG per check. The composition is as
// long as the video (Remotion clamps frames to the composition length, which would otherwise
// freeze every check near the start); only frames 0..checkFrames.length-1 are rendered.
import React from "react";
import { Freeze, useCurrentFrame } from "remotion";
import { Video, type VideoProps } from "./Video";

export type VisualCheckProps = VideoProps & { checkFrames: number[] };

export const VisualCheck: React.FC<VisualCheckProps> = ({ checkFrames, ...video }) => {
  const frame = useCurrentFrame();
  return (
    <Freeze frame={checkFrames[Math.min(frame, checkFrames.length - 1)] ?? 0}>
      <Video {...video} />
    </Freeze>
  );
};
