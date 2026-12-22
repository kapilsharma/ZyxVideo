import React from "react";
import type { Scene } from "../schema";
import type { TimedScene } from "../timing";
import { Bullets } from "./Bullets";
import { Title } from "./Title";

// One case per scene type. TypeScript fails the build if a schema type has no component.
// `timed` has the scene's own length and its spoken words (frames relative to the scene).
export const SceneView: React.FC<{ scene: Scene; timed: TimedScene }> = ({ scene, timed }) => {
  switch (scene.type) {
    case "title":
      return <Title scene={scene} />;
    case "bullets":
      return <Bullets scene={scene} timed={timed} />;
    default: {
      const unhandled: never = scene;
      throw new Error(`No component for scene type: ${JSON.stringify(unhandled)}`);
    }
  }
};
