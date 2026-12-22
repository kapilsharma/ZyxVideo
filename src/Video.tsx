import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { Captions } from "./captions/Captions";
import type { ScenesFile } from "./schema";
import { SceneView } from "./scenes";
import { theme } from "./theme";
import type { Timeline } from "./timing";
import type { Word } from "./words";

export type VideoProps = {
  // Folder name under projects/ (served as the Remotion public dir).
  project: string;
  // The validated scenes.json.
  spec: ScenesFile;
  // Scene timing derived from words.json by src/timing.ts (computed in the Node scripts).
  timeline: Timeline;
  // Whisper words for captions.
  words: Word[];
};

export const Video: React.FC<VideoProps> = ({ project, spec, timeline, words }) => (
  <AbsoluteFill style={{ background: theme.background, fontFamily: theme.fontFamily }}>
    {/* Scenes use the area above the caption band. */}
    <AbsoluteFill style={{ bottom: theme.captionBand }}>
      {timeline.scenes.map((timed, i) => (
        <Sequence key={timed.id} name={timed.id} from={timed.from} durationInFrames={timed.durationInFrames}>
          <SceneView scene={spec.scenes[i]} timed={timed} project={project} />
        </Sequence>
      ))}
    </AbsoluteFill>
    <Captions words={words} />
    <Audio src={staticFile(`${project}/${spec.voice}`)} />
  </AbsoluteFill>
);
