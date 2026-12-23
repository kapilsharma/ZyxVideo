// npm run validate -- <name>
// Checks scenes.json against src/schema.ts, that words.json matches the current recording,
// and that every scene's narration is found in it. Prints the derived timeline.
import { MAX_PADDING_MS } from "../src/timing";
import { loadProject, prepareProject, projectNameFromArgs } from "./lib";

const project = loadProject(projectNameFromArgs());
const { timeline, trim } = prepareProject(project, { writeAudio: false });
const fps = project.spec.fps;
const s = (frames: number) => (frames / fps).toFixed(2);

console.log(`✔ projects/${project.name} is valid: "${project.spec.title}" (${project.spec.format})`);
console.log(`  id      type      start    end      len   speech  match`);
timeline.scenes.forEach((t, i) => {
  const type = project.spec.scenes[i].type;
  const speech = ((t.narrationMs.end - t.narrationMs.start) / 1000).toFixed(2);
  console.log(
    `  ${t.id.padEnd(7)} ${type.padEnd(9)} ${s(t.from).padStart(6)}s ${s(t.from + t.durationInFrames).padStart(6)}s ` +
      `${s(t.durationInFrames).padStart(5)}s ${speech.padStart(6)}s  ${Math.round(t.matchRatio * 100)}%`,
  );
});
console.log(`  total ${s(timeline.durationInFrames)}s at ${fps} fps`);
if (trim) {
  console.log(
    `  silence trimming: ${(trim.originalMs / 1000).toFixed(2)}s recording, ${trim.cuts.length} pauses shortened, ` +
      `${(trim.removedMs / 1000).toFixed(2)}s removed (max pause ${project.spec.trimSilence!.maxPauseMs} ms)`,
  );
}
for (const w of timeline.warnings) console.warn(`  ⚠ ${w}`);
if (timeline.warnings.length) {
  console.warn(`  (Warnings do not block rendering. Limit is narration + ${MAX_PADDING_MS / 1000}s per scene.)`);
}
