import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { Captions } from "./captions/Captions";
import type { ScenesFile } from "./schema";
import { SceneView } from "./scenes";
import { theme } from "./theme";
import type { Timeline } from "./timing";

export type VideoProps = {
  // Folder name under projects/ (served as the Remotion public dir).
  project: string;
  // The validated scenes.json.
  spec: ScenesFile;
  // Scene timing and caption words derived from words.json by src/timing.ts (computed in the Node scripts).
  timeline: Timeline;
  // Audio file inside the project folder: the recording, or its trimmed copy (ADR 13).
  audio: string;
};

export const Video: React.FC<VideoProps> = ({ project, spec, timeline, audio }) => (
  <AbsoluteFill style={{ background: theme.background, fontFamily: theme.fontFamily }}>
    {/* Scenes use the area above the caption band. */}
    <AbsoluteFill style={{ bottom: theme.captionBand }}>
      {timeline.scenes.map((timed, i) => (
        <Sequence key={timed.id} name={timed.id} from={timed.from} durationInFrames={timed.durationInFrames}>
          <SceneView scene={spec.scenes[i]} timed={timed} project={project} />
        </Sequence>
      ))}
    </AbsoluteFill>
    <Captions words={timeline.captions} />
    <Audio src={staticFile(`${project}/${audio}`)} />
  </AbsoluteFill>
);
