import React from "react";
import { AbsoluteFill, Img, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { ImageScene } from "../schema";
import { SceneHeading } from "./SceneHeading";
import { useLayout } from "./useLayout";

// A local PNG/JPG/WebP/SVG from the project folder (an exported slide or diagram), fitted
// inside the scene area without cropping.
export const Image: React.FC<{ scene: ImageScene; project: string }> = ({ scene, project }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const layout = useLayout();
  const enter = spring({ frame, fps, config: { damping: 200 } });

  return (
    <AbsoluteFill style={{ padding: `${layout.padding * 0.6}px ${layout.padding}px`, flexDirection: "column" }}>
      {scene.heading ? <SceneHeading text={scene.heading} marginBottom={32} /> : null}
      <div style={{ flex: 1, minHeight: 0, display: "flex", justifyContent: "center", alignItems: "center" }}>
        <Img
          src={staticFile(`${project}/${scene.src}`)}
          style={{
            maxWidth: "100%",
            maxHeight: "100%",
            objectFit: "contain",
            opacity: enter,
            transform: `scale(${0.96 + 0.04 * enter})`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
