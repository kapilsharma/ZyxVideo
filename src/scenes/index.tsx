import React from "react";
import type { Scene } from "../schema";
import { Bullets } from "./Bullets";
import { Title } from "./Title";

// One case per scene type. TypeScript fails the build if a schema type has no component.
// durationInFrames is the scene's own length (useVideoConfig() gives the whole video's).
export const SceneView: React.FC<{ scene: Scene; durationInFrames: number }> = ({
  scene,
  durationInFrames,
}) => {
  switch (scene.type) {
    case "title":
      return <Title scene={scene} />;
    case "bullets":
      return <Bullets scene={scene} durationInFrames={durationInFrames} />;
    default: {
      const unhandled: never = scene;
      throw new Error(`No component for scene type: ${JSON.stringify(unhandled)}`);
    }
  }
};
