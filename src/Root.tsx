import React from "react";
import { Composition } from "remotion";
import { frameSize } from "./format";
import { loadPreviewProps } from "./preview-data";
import { Video, type VideoProps } from "./Video";
import { VisualCheck, type VisualCheckProps } from "./VisualCheck";

// Renders get their props from a props file (scripts/render.ts). Studio uses the live preview
// props written by scripts/preview.ts; the placeholder only keeps the composition valid.
const placeholderProps: VideoProps = {
  project: "demo",
  spec: {
    title: "No project loaded",
    fps: 30,
    voice: "voice.mp3",
    format: "landscape",
    captions: { enabled: true, position: "bottom", fontSize: 52, maxChars: 42 },
    transition: { type: "none", durationMs: 400 },
    scenes: [
      {
        id: "empty",
        type: "title",
        text: "No project loaded",
        subtitle: "Run npm run preview -- <name>",
        narration: "-",
      },
    ],
  },
  timeline: {
    scenes: [
      { id: "empty", from: 0, durationInFrames: 90, words: [], narrationMs: { start: 0, end: 0 }, matchRatio: 1 },
    ],
    captions: [],
    durationInFrames: 90,
    warnings: [],
  },
  audio: "voice.mp3",
};

const defaultProps: VideoProps = loadPreviewProps() ?? placeholderProps;

export const RemotionRoot: React.FC = () => (
  <>
  <Composition
    id="Video"
    component={Video}
    width={1920}
    height={1080}
    fps={30}
    durationInFrames={90}
    defaultProps={defaultProps}
    // Frame size from the project's format (ADR 25): 1920x1080 or 1080x1920.
    calculateMetadata={({ props }) => ({
      ...frameSize(props.spec.format),
      fps: props.spec.fps,
      durationInFrames: props.timeline.durationInFrames,
    })}
  />
  {/* Test-only: used by npm run test:visual (ADR 21). */}
  <Composition
    id="VisualCheck"
    component={VisualCheck}
    width={1920}
    height={1080}
    fps={30}
    durationInFrames={1}
    defaultProps={{ ...defaultProps, checkFrames: [0] } satisfies VisualCheckProps}
    // As long as the video: Remotion clamps the (frozen) frame to the composition length.
    // The visual script renders only the first checkFrames.length frames.
    calculateMetadata={({ props }) => ({
      ...frameSize(props.spec.format),
      fps: props.spec.fps,
      durationInFrames: Math.max(props.checkFrames.length, props.timeline.durationInFrames),
    })}
  />
  </>
);
