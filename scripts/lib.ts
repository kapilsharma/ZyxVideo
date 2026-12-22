// Shared helpers for the npm scripts. Cross-platform: Node APIs only, no shell.
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { scenesFileSchema, type ScenesFile } from "../src/schema";
import { buildTimeline, TimingError, type Timeline } from "../src/timing";
import type { Word, WordsFile } from "../src/words";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const PROJECTS_DIR = path.join(ROOT, "projects");
export const OUT_DIR = path.join(ROOT, "out");

// Remotion ships ffmpeg/ffprobe; they are not on PATH on the target machine.
const COMPOSITOR_DIR = path.join(ROOT, "node_modules", "@remotion", "compositor-win32-x64-msvc");
const exe = (name: string) => (process.platform === "win32" ? `${name}.exe` : name);
export const FFMPEG = path.join(COMPOSITOR_DIR, exe("ffmpeg"));
export const FFPROBE = path.join(COMPOSITOR_DIR, exe("ffprobe"));

export const fail = (message: string): never => {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
};

// First argument that is not a --flag, e.g. `npm run render -- demo`.
export const projectNameFromArgs = (): string => {
  const name = process.argv.slice(2).find((a) => !a.startsWith("--"));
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
  const voicePath = path.join(dir, spec.voice);
  if (opts.requireVoice !== false && !fs.existsSync(voicePath)) {
    fail(`Voice file not found: ${path.relative(ROOT, voicePath)}`);
  }
  spec.scenes.forEach((scene, i) => {
    if (scene.type === "image" && !fs.existsSync(path.join(dir, scene.src))) {
      fail(`scene "${scene.id}" (#${i + 1}), src: file not found: ${path.relative(ROOT, path.join(dir, scene.src))}`);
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

// Props go through a file: inline JSON loses its quotes on the Windows command line.
export const writePropsFile = (project: LoadedProject, timeline: Timeline, words: Word[]): string => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const file = path.join(OUT_DIR, `${project.name}.props.json`);
  const props = { project: project.name, spec: project.spec, timeline, words };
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
