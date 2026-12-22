// npm run captions -- <name>
// voice file -> projects/<name>/words.json (word-level timestamps), using a local
// whisper.cpp (ADR 7). Installs whisper.cpp and the model on first run.
import fs from "node:fs";
import path from "node:path";
import {
  downloadWhisperModel,
  installWhisperCpp,
  toCaptions,
  transcribe,
  type WhisperModel,
} from "@remotion/install-whisper-cpp";
import type { WordsFile } from "../src/words";
import { cleanWords } from "./clean-words";
import { FFMPEG, OUT_DIR, ROOT, fail, loadProject, projectNameFromArgs, run, sha1File } from "./lib";

const WHISPER_VERSION = "1.9.2"; // see ADR 7 before changing
const MODEL: WhisperModel = "base.en";
const WHISPER_DIR = path.join(ROOT, "whisper.cpp");

// The v1.9.2 zip unpacks to Release/, but the helper expects build/bin/ (ADR 7 workaround).
const fixWhisperLayout = () => {
  const release = path.join(WHISPER_DIR, "Release");
  const bin = path.join(WHISPER_DIR, "build", "bin");
  if (fs.existsSync(release) && !fs.existsSync(bin)) {
    fs.mkdirSync(path.dirname(bin), { recursive: true });
    fs.renameSync(release, bin);
  }
};

const ensureWhisper = async () => {
  fixWhisperLayout();
  await installWhisperCpp({ version: WHISPER_VERSION, to: WHISPER_DIR, printOutput: false });
  fixWhisperLayout();
  await downloadWhisperModel({ model: MODEL, folder: WHISPER_DIR, printOutput: false });
};

const main = async () => {
  const project = loadProject(projectNameFromArgs());
  const started = Date.now();

  console.log(`Preparing whisper.cpp ${WHISPER_VERSION} with model ${MODEL}...`);
  await ensureWhisper();

  // transcribe() needs 16 kHz mono WAV.
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const wav = path.join(OUT_DIR, `${project.name}.16k.wav`);
  run(FFMPEG, [
    "-y", "-hide_banner", "-loglevel", "error",
    "-i", project.voicePath,
    "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le",
    wav,
  ]);

  console.log(`Transcribing ${path.relative(ROOT, project.voicePath)}...`);
  const prevCwd = process.cwd();
  process.chdir(OUT_DIR); // transcribe() writes a temp file in the working directory
  let output;
  try {
    output = await transcribe({
      inputPath: wav,
      whisperPath: WHISPER_DIR,
      whisperCppVersion: WHISPER_VERSION,
      model: MODEL,
      modelFolder: WHISPER_DIR,
      tokenLevelTimestamps: true,
      language: "en",
      printOutput: false,
      // Flash attention is on by default in whisper.cpp 1.9 and silently disables DTW.
      additionalArgs: ["--no-flash-attn"],
    });
  } catch (e) {
    fail(`Whisper failed: ${(e as Error).message}`);
  } finally {
    process.chdir(prevCwd);
  }

  const { words, usedDtw } = cleanWords(toCaptions({ whisperCppOutput: output! }).captions);
  if (words.length === 0) fail("Whisper heard no words. Check the voice file.");
  if (!usedDtw) console.warn("⚠ No DTW timestamps: word times may be off by up to ~1.5 s.");

  const file: WordsFile = {
    version: 1,
    voice: project.spec.voice,
    voiceSha1: sha1File(project.voicePath),
    model: MODEL,
    words,
  };
  const out = path.join(project.dir, "words.json");
  fs.writeFileSync(out, JSON.stringify(file, null, 1) + "\n");
  fs.rmSync(wav, { force: true });

  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`✔ ${words.length} words -> ${path.relative(ROOT, out)} in ${secs}s`);
  console.log(`  "${words.map((w) => w.text).join(" ").slice(0, 160)}..."`);
};

await main();
