// npm run make-tone -- <name> [--force]
// Writes a quiet sine tone as projects/<name>/<voice> so a project can render before a real
// recording exists. Never overwrites an existing voice file unless --force is given.
import fs from "node:fs";
import path from "node:path";
import { buildTimeline } from "../src/timing";
import { FFMPEG, ROOT, fail, hasFlag, loadProject, projectNameFromArgs, run } from "./lib";

const project = loadProject(projectNameFromArgs(), { requireVoice: false });
if (fs.existsSync(project.voicePath) && !hasFlag("--force")) {
  fail(`${path.relative(ROOT, project.voicePath)} already exists. Use --force to replace it.`);
}

const seconds = buildTimeline(project.spec).durationInFrames / project.spec.fps;
run(FFMPEG, [
  "-y", "-hide_banner", "-loglevel", "error",
  "-f", "lavfi", "-i", `sine=frequency=440:duration=${seconds}`,
  "-af", "volume=0.15",
  "-c:a", "libmp3lame", "-b:a", "128k",
  project.voicePath,
]);
console.log(`✔ Wrote ${seconds}s placeholder tone to ${path.relative(ROOT, project.voicePath)}`);
