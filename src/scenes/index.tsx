import React from "react";
import type { Scene } from "../schema";
import type { TimedScene } from "../timing";
import { Bullets } from "./Bullets";
import { Chart } from "./Chart";
import { Chart3d } from "./Chart3d";
import { Code } from "./Code";
import { Flow } from "./Flow";
import { Split } from "./Split";
import { Table } from "./Table";
import { Image } from "./Image";
import { Title } from "./Title";

// One case per scene type. TypeScript fails the build if a schema type has no component.
// `timed` has the scene's own length and its spoken words (frames relative to the scene).
export const SceneView: React.FC<{ scene: Scene; timed: TimedScene; project: string }> = ({
  scene,
  timed,
  project,
}) => {
  switch (scene.type) {
    case "title":
      return <Title scene={scene} />;
    case "bullets":
      return <Bullets scene={scene} timed={timed} />;
    case "code":
      return <Code scene={scene} />;
    case "image":
      return <Image scene={scene} project={project} />;
    case "chart":
      return <Chart scene={scene} />;
    case "flow":
      return <Flow scene={scene} timed={timed} />;
    case "table":
      return <Table scene={scene} timed={timed} />;
    case "chart3d":
      return <Chart3d scene={scene} timed={timed} />;
    case "split":
      return <Split scene={scene} timed={timed} project={project} />;
    default: {
      const unhandled: never = scene;
      throw new Error(`No component for scene type: ${JSON.stringify(unhandled)}`);
    }
  }
};
