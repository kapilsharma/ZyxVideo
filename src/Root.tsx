import React from "react";
import { Composition } from "remotion";
import { buildTimeline } from "./timing";
import { Video, type VideoProps } from "./Video";

// Real props always come from a props file written by scripts/render.ts or scripts/preview.ts.
// These defaults only keep the composition valid when nothing is passed.
const defaultProps: VideoProps = {
  project: "demo",
  spec: {
    title: "No project loaded",
    fps: 30,
    voice: "voice.mp3",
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
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Video"
    component={Video}
    width={1920}
    height={1080}
    fps={30}
    durationInFrames={1}
    defaultProps={defaultProps}
    calculateMetadata={({ props }) => ({
      fps: props.spec.fps,
      durationInFrames: buildTimeline(props.spec).durationInFrames,
    })}
  />
);
