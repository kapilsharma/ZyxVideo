// npm run test:visual            -> render the fixture's check frames and compare them with
//                                    tests/visual/reference/*.png
// npm run test:visual -- --update -> accept the new frames as the references (review them!);
//                                    only references that changed are rewritten
// (ADR 21) One render pass of the VisualCheck composition gives one PNG per check; one pass
// per format (landscape, then portrait, ADR 25).
import fs from "node:fs";
import path from "node:path";
import { checks, PROJECT, spec, words, AUDIO } from "../tests/visual/fixture";
import { frameSize } from "../src/format";
import type { ThemeSettings, VideoFormat } from "../src/schema";
import { buildTimeline } from "../src/timing";
import { FFMPEG, OUT_DIR, PROJECTS_DIR, ROOT, fail, hasFlag, run, runRemotion } from "./lib";
import { compareImages, decodePng, encodePngRgb } from "./png";

// A check fails if more than this share of pixels changed noticeably (0.01% ≈ 50 pixels at
// 960x540). Renders on this machine are pixel-identical run to run, so this only absorbs rare
// anti-aliasing noise; 0.1% missed a changed ✓ colour.
const MAX_CHANGED_RATIO = 0.0001;
const REF_DIR = path.join(ROOT, "tests", "visual", "reference");
const WORK = path.join(OUT_DIR, "visual");
const update = hasFlag("--update");

const timeline = buildTimeline(spec, words);
const frames = checks.map((c) => {
  const s = timeline.scenes.find((x) => x.id === c.scene);
  if (!s) fail(`visual fixture: no scene "${c.scene}"`);
  return s!.from + Math.min(s!.durationInFrames - 1, Math.round(s!.durationInFrames * c.at));
});

// projects/ is gitignored: copy the fixture's assets from tests/visual/assets into
// projects/_visual (Remotion serves files from projects/), and make a silent audio track.
const fixtureDir = path.join(PROJECTS_DIR, PROJECT);
fs.mkdirSync(fixtureDir, { recursive: true });
const ASSETS = path.join(ROOT, "tests", "visual", "assets");
for (const f of fs.readdirSync(ASSETS)) fs.copyFileSync(path.join(ASSETS, f), path.join(fixtureDir, f));
const audio = path.join(fixtureDir, AUDIO);
if (!fs.existsSync(audio)) {
  const secs = Math.ceil(timeline.durationInFrames / spec.fps) + 1;
  run(FFMPEG, ["-y", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", String(secs), "-c:a", "libmp3lame", "-b:a", "32k", audio]);
}

fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(REF_DIR, { recursive: true });

// Every check in both shapes (ADR 25): landscape references keep their names, portrait ones
// are prefixed "portrait-". The light colour preset (ADR 27) is checked in landscape as "light-".
const formats: { format: VideoFormat; prefix: string; theme?: ThemeSettings }[] = [
  { format: "landscape", prefix: "" },
  { format: "portrait", prefix: "portrait-" },
  { format: "landscape", prefix: "light-", theme: { preset: "light", colors: {} } },
];

let failed = 0;
let updated = 0;
const total = checks.length * formats.length;
for (const { format, prefix, theme } of formats) {
  const variant = `${prefix}${format}`;
  const dir = path.join(WORK, `frames-${variant}`);
  fs.mkdirSync(dir, { recursive: true });
  const propsFile = path.join(WORK, `props-${variant}.json`);
  fs.writeFileSync(propsFile, JSON.stringify({ project: PROJECT, spec: { ...spec, format, theme }, timeline, audio: AUDIO, checkFrames: frames }));

  const size = frameSize(format);
  console.log(`Rendering ${checks.length} ${prefix}${format} check frames (${size.width / 2}x${size.height / 2})...`);
  const started = Date.now();
  runRemotion([
    "render", "src/index.ts", "VisualCheck", dir,
    `--props=${propsFile}`, "--sequence", "--image-format=png", "--scale=0.5",
    "--image-sequence-pattern=[frame].[ext]", "--log=error",
    `--frames=0-${checks.length - 1}`,
  ]);
  console.log(`  rendered in ${((Date.now() - started) / 1000).toFixed(1)}s`);

  // Remotion zero-pads the frame number; match files by number.
  const rendered = new Map(
    fs.readdirSync(dir).filter((f) => f.endsWith(".png")).map((f) => [Number(path.parse(f).name), path.join(dir, f)]),
  );

  checks.forEach((c, i) => {
    const name = `${prefix}${c.name}`;
    const actualFile = rendered.get(i);
    if (!actualFile) fail(`frame ${i} (${name}) was not rendered`);
    const ref = path.join(REF_DIR, `${name}.png`);
    const actual = decodePng(fs.readFileSync(actualFile!));
    const cmp = fs.existsSync(ref) ? compareImages(decodePng(fs.readFileSync(ref)), actual) : null;
    const same = cmp !== null && cmp.sameSize && cmp.changedRatio <= MAX_CHANGED_RATIO;
    if (update) {
      // Only rewrite references that changed, so the update says exactly what moved.
      if (same) return;
      fs.copyFileSync(actualFile!, ref);
      updated++;
      console.log(`  updated  ${name}${cmp ? "" : " (new)"}`);
      return;
    }
    if (!cmp) {
      failed++;
      console.log(`  ✖ ${name}: no reference image. Run: npm run test:visual -- --update`);
      return;
    }
    const pct = (cmp.changedRatio * 100).toFixed(3);
    if (same) {
      console.log(`  ✔ ${name.padEnd(28)} ${pct}% changed`);
      return;
    }
    failed++;
    fs.copyFileSync(actualFile!, path.join(WORK, `${name}.actual.png`));
    if (cmp.diff) fs.writeFileSync(path.join(WORK, `${name}.diff.png`), encodePngRgb(actual.width, actual.height, cmp.diff));
    console.log(
      `  ✖ ${name.padEnd(28)} ${cmp.sameSize ? `${pct}% of pixels changed` : "size differs"} ` +
        `-> out/visual/${name}.actual.png, ${name}.diff.png (changes in red)`,
    );
  });
}

if (update) {
  console.log(
    updated
      ? `\n✔ ${updated} of ${total} reference images written to tests/visual/reference/. Look at them before committing.`
      : `\n✔ all ${total} reference images already match; nothing written`,
  );
} else if (failed) {
  fail(`${failed} of ${total} visual checks failed. If the change is intended: npm run test:visual -- --update`);
} else {
  console.log(`\n✔ all ${total} visual checks match`);
}
