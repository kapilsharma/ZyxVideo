import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import type { ScenesFile } from "./schema";
import { SceneView } from "./scenes";
import { theme } from "./theme";
import { buildTimeline } from "./timing";

export type VideoProps = {
  // Folder name under projects/ (served as the Remotion public dir).
  project: string;
  // The validated scenes.json (passed in through a props file by scripts/render.ts).
  spec: ScenesFile;
};

export const Video: React.FC<VideoProps> = ({ project, spec }) => {
  const timeline = buildTimeline(spec);
  return (
    <AbsoluteFill style={{ background: theme.background, fontFamily: theme.fontFamily }}>
      {timeline.scenes.map(({ scene, from, durationInFrames }) => (
        <Sequence key={scene.id} name={scene.id} from={from} durationInFrames={durationInFrames}>
          <SceneView scene={scene} durationInFrames={durationInFrames} />
        </Sequence>
      ))}
      <Audio src={staticFile(`${project}/${spec.voice}`)} />
    </AbsoluteFill>
  );
};
