// npm run render -- <name>        -> out/<name>.mp4        (1920x1080)
// npm run render:draft -- <name>  -> out/<name>-draft.mp4  (1280x720, faster)
// Portrait projects ("format": "portrait", or --format portrait) render 1080x1920 (draft
// 720x1280) to out/<name>-portrait.mp4, so both shapes of one project can sit side by side.
// Add --scene <id> (or --scene <id1>,<id2>) to render only those scenes, with their audio:
//   npm run render:draft -- demo --scene s3   -> out/demo-s3-draft.mp4
import path from "node:path";
import { formatSuffix, frameSize } from "../src/format";
import { sceneFrameRange } from "../src/frames";
import {
  FFPROBE,
  OUT_DIR,
  ROOT,
  fail,
  flagValue,
  hasFlag,
  loadProject,
  prepareProject,
  projectNameFromArgs,
  run,
  runRemotion,
  writePropsFile,
} from "./lib";

const draft = hasFlag("--draft");
const project = loadProject(projectNameFromArgs());
const prepared = prepareProject(project, { writeAudio: true });
for (const w of prepared.timeline.warnings) console.warn(`⚠ ${w}`);
if (prepared.trim) {
  console.log(`Trimmed ${(prepared.trim.removedMs / 1000).toFixed(1)}s of silence (${prepared.trim.cuts.length} cuts) -> ${prepared.audio}`);
}
const propsFile = writePropsFile(project, prepared);
const sceneArg = flagValue("--scene");
const sceneIds = sceneArg ? sceneArg.split(",").map((s) => s.trim()).filter(Boolean) : [];
let range: { first: number; last: number } | null = null;
if (sceneArg !== undefined) {
  try {
    range = sceneFrameRange(prepared.timeline, sceneIds);
  } catch (e) {
    fail((e as Error).message);
  }
}
const suffix = `${formatSuffix(project.spec.format)}${sceneIds.length ? `-${sceneIds.join("-")}` : ""}${draft ? "-draft" : ""}`;
const output = path.join(OUT_DIR, `${project.name}${suffix}.mp4`);

const args = [
  "render",
  "src/index.ts",
  "Video",
  output,
  `--props=${propsFile}`,
  "--codec=h264",
];
// 1920 * 2/3 = 1280, 1080 * 2/3 = 720 (portrait: 720x1280).
if (draft) args.push("--scale=0.6666666666666666", "--crf=28");
if (range) {
  args.push(`--frames=${range.first}-${range.last}`);
  console.log(`Scenes ${sceneIds.join(", ")}: frames ${range.first}-${range.last} (${((range.first) / 30).toFixed(2)}s-${((range.last + 1) / 30).toFixed(2)}s)`);
}

const size = frameSize(project.spec.format);
const k = draft ? 2 / 3 : 1;
console.log(`Rendering ${draft ? "draft" : "full"} ${project.spec.format} (${Math.round(size.width * k)}x${Math.round(size.height * k)}): ${path.relative(ROOT, output)}`);
const started = Date.now();
runRemotion(args);
const seconds = ((Date.now() - started) / 1000).toFixed(1);

const probe = JSON.parse(
  run(FFPROBE, [
    "-v", "error",
    "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate:format=duration",
    "-of", "json",
    output,
  ]),
) as {
  streams: { codec_type: string; codec_name: string; width?: number; height?: number; r_frame_rate?: string }[];
  format: { duration: string };
};

const v = probe.streams.find((s) => s.codec_type === "video");
const a = probe.streams.find((s) => s.codec_type === "audio");
console.log(`\n✔ ${path.relative(ROOT, output)} rendered in ${seconds}s`);
console.log(`  video: ${v ? `${v.codec_name} ${v.width}x${v.height} @ ${v.r_frame_rate}` : "MISSING"}`);
console.log(`  audio: ${a ? a.codec_name : "MISSING"}`);
console.log(`  duration: ${Number(probe.format.duration).toFixed(2)}s`);
