// Shared helpers for the npm scripts. Cross-platform: Node APIs only, no shell.
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { scenesFileSchema, videoFormats, type ScenesFile, type VideoFormat } from "../src/schema";
import { readabilityWarnings } from "../src/fit";
import { resolveTheme, themeWarnings } from "../src/theme";
import { layoutFor } from "../src/format";
import { buildTimeline, TimingError, type Timeline } from "../src/timing";
import { applyCuts, computeCuts, keptSegments, parseSilences, totalCut, type Interval } from "../src/trim";
import type { Word, WordsFile } from "../src/words";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const PROJECTS_DIR = path.join(ROOT, "projects");
export const OUT_DIR = path.join(ROOT, "out");

// Remotion ships ffmpeg/ffprobe; they are not on PATH on the target machine.
const COMPOSITOR_DIR = path.join(ROOT, "node_modules", "@remotion", "compositor-win32-x64-msvc");
const exe = (name: string) => (process.platform === "win32" ? `${name}.exe` : name);
export const FFMPEG = path.join(COMPOSITOR_DIR, exe("ffmpeg"));
export const FFPROBE = path.join(COMPOSITOR_DIR, exe("ffprobe"));

// In watch mode (npm run preview) a problem must not end the process: fail() throws instead.
export class FailError extends Error {}
let throwOnFail = false;
export const setThrowOnFail = (on: boolean) => {
  throwOnFail = on;
};

export const fail = (message: string): never => {
  if (throwOnFail) throw new FailError(message);
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
};

// Flags that take a value as the next argument (`--scene s3`); `--scene=s3` also works.
const VALUE_FLAGS = new Set(["--scene", "--format"]);

// Value of `--name=value` or `--name value`, if given.
export const flagValue = (flag: string): string | undefined => {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith(`${flag}=`)) return args[i].slice(flag.length + 1);
    if (args[i] === flag) return args[i + 1];
  }
  return undefined;
};

// First argument that is not a --flag (or a flag's value), e.g. `npm run render -- demo`.
export const projectNameFromArgs = (): string => {
  const args = process.argv.slice(2);
  const name = args.find((a, i) => !a.startsWith("--") && !VALUE_FLAGS.has(args[i - 1]));
  if (!name) fail("Missing project name. Usage: npm run <script> -- <name>");
  if (!/^[a-zA-Z0-9_-]+$/.test(name!)) fail(`Invalid project name "${name}"`);
  return name!;
};

export const hasFlag = (flag: string) => process.argv.includes(flag);

export type LoadedProject = {
  name: string;
  dir: string;
  spec: ScenesFile;
  voicePath: string;
};

// Reads and validates projects/<name>/scenes.json. Exits with a readable error on any problem.
export const loadProject = (name: string, opts: { requireVoice?: boolean } = {}): LoadedProject => {
  const dir = path.join(PROJECTS_DIR, name);
  const file = path.join(dir, "scenes.json");
  if (!fs.existsSync(file)) fail(`Not found: ${path.relative(ROOT, file)}`);

  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    fail(`${path.relative(ROOT, file)} is not valid JSON: ${(e as Error).message}`);
  }

  const result = scenesFileSchema.safeParse(raw);
  if (!result.success) {
    const scenes = (raw as { scenes?: { id?: string }[] })?.scenes;
    const lines = result.error.issues.map((issue) => {
      const [first, index, ...rest] = issue.path;
      if (first === "scenes" && typeof index === "number") {
        const id = scenes?.[index]?.id ?? "?";
        const field = rest.length ? rest.join(".") : "(scene)";
        return `  - scene "${id}" (#${index + 1}), ${field}: ${issue.message}`;
      }
      return `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`;
    });
    fail(`${path.relative(ROOT, file)} failed validation:\n${lines.join("\n")}`);
  }

  const spec = result.data!;
  // --format landscape|portrait overrides the file (ADR 25): one project, both shapes.
  const format = flagValue("--format");
  if (format !== undefined) {
    if (!(videoFormats as readonly string[]).includes(format)) fail(`--format must be one of: ${videoFormats.join(", ")} (got "${format}")`);
    spec.format = format as VideoFormat;
  }
  const voicePath = path.join(dir, spec.voice);
  if (opts.requireVoice !== false && !fs.existsSync(voicePath)) {
    fail(`Voice file not found: ${path.relative(ROOT, voicePath)}`);
  }
  spec.scenes.forEach((scene, i) => {
    const images: [string, string][] =
      scene.type === "image"
        ? [["src", scene.src]]
        : scene.type === "split"
          ? (["left", "right"] as const).flatMap((side) => (scene[side].image ? [[`${side}.image`, scene[side].image!]] : [])) as [string, string][]
          : [];
    for (const [field, file] of images) {
      if (!fs.existsSync(path.join(dir, file))) {
        fail(`scene "${scene.id}" (#${i + 1}), ${field}: file not found: ${path.relative(ROOT, path.join(dir, file))}`);
      }
    }
  });
  return { name, dir, spec, voicePath };
};

export const sha1File = (file: string) =>
  crypto.createHash("sha1").update(fs.readFileSync(file)).digest("hex");

// Reads projects/<name>/words.json and checks it was made from the current voice file.
export const loadWords = (project: LoadedProject): Word[] => {
  const file = path.join(project.dir, "words.json");
  const hint = `Run: npm run captions -- ${project.name}`;
  if (!fs.existsSync(file)) fail(`${path.relative(ROOT, file)} not found. ${hint}`);
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as WordsFile;
  if (data.voice !== project.spec.voice || data.voiceSha1 !== sha1File(project.voicePath)) {
    fail(`${path.relative(ROOT, file)} was made from a different recording. ${hint}`);
  }
  return data.words;
};

// Scene timing from words.json. Exits with the failing scene(s) named.
export const loadTimeline = (project: LoadedProject, words: Word[]): Timeline => {
  try {
    return buildTimeline(project.spec, words);
  } catch (e) {
    if (e instanceof TimingError) fail(e.message);
    throw e;
  }
};

export type TrimInfo = { cuts: Interval[]; removedMs: number; originalMs: number };

export const audioDurationMs = (file: string): number =>
  Math.round(Number(run(FFPROBE, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).trim()) * 1000);

// ffmpeg silencedetect on the recording (silences of 200 ms or more).
export const detectSilences = (file: string, thresholdDb: number, durationMs: number): Interval[] => {
  const res = spawnSync(
    FFMPEG,
    ["-hide_banner", "-nostats", "-i", file, "-af", `silencedetect=noise=${thresholdDb}dB:d=0.2`, "-f", "null", "-"],
    { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (res.status !== 0) fail(`ffmpeg silencedetect failed:\n${res.stderr}`);
  return parseSilences(res.stderr, durationMs);
};

// Writes the trimmed recording next to the original as <voice>.trimmed.m4a (gitignored).
// AAC 256 kbit/s: transparent quality, ~19 MB per 10 min (WAV was ~110 MB). Remotion's
// bundled ffmpeg has no FLAC encoder.
const writeTrimmedAudio = (project: LoadedProject, cuts: Interval[], durationMs: number): string => {
  const segments = keptSegments(cuts, durationMs);
  const parts = segments.map(
    (seg, i) => `[0:a]atrim=start=${seg.startMs / 1000}:end=${seg.endMs / 1000},asetpts=PTS-STARTPTS[a${i}]`,
  );
  const filter = `${parts.join(";")};${segments.map((_, i) => `[a${i}]`).join("")}concat=n=${segments.length}:v=0:a=1[out]`;
  const name = `${path.basename(project.spec.voice, path.extname(project.spec.voice))}.trimmed.m4a`;
  run(FFMPEG, [
    "-y", "-hide_banner", "-loglevel", "error",
    "-i", project.voicePath,
    "-filter_complex", filter, "-map", "[out]",
    "-c:a", "libfdk_aac", "-b:a", "256k",
    "-f", "mp4", // the build has no "ipod" muxer that .m4a would pick
    path.join(project.dir, name),
  ]);
  return name;
};

export type Prepared = {
  timeline: Timeline;
  audio: string; // file inside the project folder that the video plays
  trim: TrimInfo | null;
};

// Everything the renderer needs: words (trimmed if enabled), the timeline, and the audio file.
// writeAudio=false (validate) computes the trim without writing the trimmed audio.
export const prepareProject = (project: LoadedProject, opts: { writeAudio: boolean }): Prepared => {
  let words = loadWords(project);
  let audio = project.spec.voice;
  let trim: TrimInfo | null = null;
  const settings = project.spec.trimSilence;
  if (settings) {
    const originalMs = audioDurationMs(project.voicePath);
    const silences = detectSilences(project.voicePath, settings.thresholdDb, originalMs);
    const cuts = computeCuts(silences, words, originalMs, { maxPauseMs: settings.maxPauseMs });
    words = applyCuts(words, cuts);
    trim = { cuts, removedMs: totalCut(cuts), originalMs };
    if (opts.writeAudio && cuts.length) audio = writeTrimmedAudio(project, cuts, originalMs);
  }
  const timeline = loadTimeline(project, words);
  // Text too small for the format (long code lines in portrait, ...), ADR 25.
  timeline.warnings.push(...readabilityWarnings(project.spec, layoutFor(project.spec.format)));
  timeline.warnings.push(...themeWarnings(resolveTheme(project.spec.theme)));
  return { timeline, audio, trim };
};

// Props go through a file: inline JSON loses its quotes on the Windows command line.
export const writePropsFile = (project: LoadedProject, prepared: Prepared): string => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const file = path.join(OUT_DIR, `${project.name}.props.json`);
  const props = { project: project.name, spec: project.spec, timeline: prepared.timeline, audio: prepared.audio };
  fs.writeFileSync(file, JSON.stringify(props));
  return file;
};

// Runs the local Remotion CLI with node directly (no npx, no shell quoting issues).
export const runRemotion = (args: string[]) => {
  const cli = path.join(ROOT, "node_modules", "@remotion", "cli", "remotion-cli.js");
  const res = spawnSync(process.execPath, [cli, ...args], { cwd: ROOT, stdio: "inherit" });
  if (res.status !== 0) fail(`remotion ${args[0]} failed (exit code ${res.status})`);
};

export const run = (cmd: string, args: string[]) => {
  const res = spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8" });
  if (res.error) fail(`Could not run ${path.basename(cmd)}: ${res.error.message}`);
  if (res.status !== 0) fail(`${path.basename(cmd)} failed:\n${res.stderr}`);
  return res.stdout;
};
