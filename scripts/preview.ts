// npm run preview -- <name>
// Opens Remotion Studio with projects/<name> loaded, and keeps it in sync: when scenes.json,
// words.json, the voice file or an image changes, the preview props are recomputed and
// Studio reloads by itself (ADR 20). If a change is invalid, the error is printed and the
// last good preview stays on screen.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { FailError, ROOT, loadProject, prepareProject, projectNameFromArgs, setThrowOnFail } from "./lib";

const name = projectNameFromArgs();
const PROPS_FILE = path.join(ROOT, "src", "generated", "preview-props.json");

// Returns true if the preview was updated.
const refresh = (reason: string): boolean => {
  try {
    const project = loadProject(name);
    const prepared = prepareProject(project, { writeAudio: true });
    const props = { project: project.name, spec: project.spec, timeline: prepared.timeline, audio: prepared.audio };
    const json = JSON.stringify(props);
    if (fs.existsSync(PROPS_FILE) && fs.readFileSync(PROPS_FILE, "utf8") === json) return false;
    fs.mkdirSync(path.dirname(PROPS_FILE), { recursive: true });
    fs.writeFileSync(PROPS_FILE, json);
    const secs = (prepared.timeline.durationInFrames / project.spec.fps).toFixed(1);
    console.log(`✔ preview updated (${reason}): ${project.spec.scenes.length} scenes, ${secs}s`);
    for (const w of prepared.timeline.warnings) console.warn(`  ⚠ ${w}`);
    return true;
  } catch (e) {
    if (!(e instanceof FailError)) throw e;
    console.error(`✖ not updated (${reason}), keeping the last good preview:\n${e.message}`);
    return false;
  }
};

// First load must succeed, as before.
const first = (() => {
  setThrowOnFail(true);
  try {
    return refresh("start");
  } catch (e) {
    throw e;
  }
})();
if (!first && !fs.existsSync(PROPS_FILE)) process.exit(1);

// Watch the project folder (scenes.json, words.json, voice, images). Editors often write a
// file in several steps, so wait until changes settle.
let timer: NodeJS.Timeout | null = null;
const changed = new Set<string>();
fs.watch(path.join(ROOT, "projects", name), (_event, file) => {
  if (!file || file.includes(".trimmed.") || file.startsWith(".")) return;
  changed.add(file);
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    const files = [...changed].join(", ");
    changed.clear();
    refresh(files);
  }, 400);
});
console.log(`Watching projects/${name} for changes. Studio reloads by itself. Ctrl+C to stop.`);

const studio = spawn(process.execPath, [path.join(ROOT, "node_modules", "@remotion", "cli", "remotion-cli.js"), "studio", "src/index.ts"], {
  cwd: ROOT,
  stdio: "inherit",
});
studio.on("exit", (code) => process.exit(code ?? 0));
