// npm run validate -- <name>
// Checks projects/<name>/scenes.json against src/schema.ts and that the voice file exists.
import { buildTimeline } from "../src/timing";
import { loadProject, projectNameFromArgs } from "./lib";

const project = loadProject(projectNameFromArgs());
const timeline = buildTimeline(project.spec);
const fps = project.spec.fps;

console.log(`✔ projects/${project.name}/scenes.json is valid: "${project.spec.title}"`);
for (const { scene, from, durationInFrames } of timeline.scenes) {
  const start = (from / fps).toFixed(2);
  const end = ((from + durationInFrames) / fps).toFixed(2);
  console.log(`  ${scene.id.padEnd(6)} ${scene.type.padEnd(8)} ${start}s – ${end}s`);
}
console.log(`  total ${(timeline.durationInFrames / fps).toFixed(2)}s at ${fps} fps`);
