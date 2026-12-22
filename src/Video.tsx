import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "./captions/Captions";
import type { CaptionSettings, ScenesFile } from "./schema";
import { SceneView } from "./scenes";
import { theme } from "./theme";
import type { Timeline } from "./timing";
import { overlapFrames, transitionState, type TransitionType } from "./transitions";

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

type Edge = { type: TransitionType; frames: number };

// Applies the enter/exit transition of one scene (ADR 15). Frames are relative to the scene.
const SceneTransition: React.FC<{ duration: number; enter: Edge; exit: Edge; children: React.ReactNode }> = ({
  duration,
  enter,
  exit,
  children,
}) => {
  const frame = useCurrentFrame();
  const { opacity, translateX } = transitionState(frame, duration, enter.type, enter.frames, exit.type, exit.frames);
  return <AbsoluteFill style={{ opacity, transform: `translateX(${translateX}px)` }}>{children}</AbsoluteFill>;
};

// For each boundary i (between scene i-1 and i): how scene i enters and for how many frames.
const enterEdges = (spec: ScenesFile, timeline: Timeline): Edge[] => {
  const requested = Math.round((spec.transition.durationMs / 1000) * spec.fps);
  return timeline.scenes.map((t, i) => {
    if (i === 0) return { type: "none", frames: 0 };
    const type = spec.scenes[i].transition ?? spec.transition.type;
    const frames = type === "none" ? 0 : overlapFrames(requested, timeline.scenes[i - 1].durationInFrames, t.durationInFrames);
    return { type, frames };
  });
};

export const Video: React.FC<VideoProps> = ({ project, spec, timeline, audio }) => {
  const enters = enterEdges(spec, timeline);
  const none: Edge = { type: "none", frames: 0 };
  return (
    <AbsoluteFill style={{ background: theme.background, fontFamily: theme.fontFamily }}>
      {/* Scenes use the area outside the caption band (none when captions are off). */}
      <AbsoluteFill style={captionInset(spec.captions)}>
        {timeline.scenes.map((timed, i) => {
          // A scene stays up while the next one transitions in over it.
          const exit = enters[i + 1] ?? none;
          return (
            <Sequence
              key={timed.id}
              name={timed.id}
              from={timed.from}
              durationInFrames={timed.durationInFrames + exit.frames}
            >
              <SceneTransition duration={timed.durationInFrames} enter={enters[i]} exit={exit}>
                <SceneView scene={spec.scenes[i]} timed={timed} project={project} />
              </SceneTransition>
            </Sequence>
          );
        })}
      </AbsoluteFill>
      <Captions words={timeline.captions} settings={spec.captions} />
      <Audio src={staticFile(`${project}/${audio}`)} />
    </AbsoluteFill>
  );
};
