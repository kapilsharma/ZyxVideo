import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { Captions } from "./captions/Captions";
import type { CaptionSettings, ScenesFile } from "./schema";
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

// Band reserved for captions: scales with the font size (200 px at the default 52 px).
const captionInset = (c: CaptionSettings): React.CSSProperties => {
  if (!c.enabled) return {};
  const band = Math.round(theme.captionBand * (c.fontSize / 52));
  return c.position === "top" ? { top: band } : { bottom: band };
};

export const Video: React.FC<VideoProps> = ({ project, spec, timeline, audio }) => (
  <AbsoluteFill style={{ background: theme.background, fontFamily: theme.fontFamily }}>
    {/* Scenes use the area outside the caption band (none when captions are off). */}
    <AbsoluteFill style={captionInset(spec.captions)}>
      {timeline.scenes.map((timed, i) => (
        <Sequence key={timed.id} name={timed.id} from={timed.from} durationInFrames={timed.durationInFrames}>
          <SceneView scene={spec.scenes[i]} timed={timed} project={project} />
        </Sequence>
      ))}
    </AbsoluteFill>
    <Captions words={timeline.captions} settings={spec.captions} />
    <Audio src={staticFile(`${project}/${audio}`)} />
  </AbsoluteFill>
);
