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
import { tokenize } from "../src/text";
import type { Word, WordsFile } from "../src/words";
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

type RawCaption = { text: string; startMs: number; endMs: number; timestampMs: number | null };

// DTW times land on average ~90 ms after the word starts (measured against silence
// detection on 2026-12-22), so shift them slightly earlier.
const DTW_SHIFT_MS = 80;
// Longest a word is assumed to last when a pause follows it.
const wordMaxMs = (text: string) => 150 + 70 * text.length;

// Whisper output -> clean words.
// - Start times come from DTW (timestampMs). Whisper's segment offsets stretch words over
//   pauses by up to 1.5 s; DTW stays within ~0.1 s. Offsets are only a fallback.
// - Sub-word tokens (no leading space) and punctuation merge into the previous word.
// - Markers like [BLANK_AUDIO] are dropped.
// - End = next word's start, capped by an estimate of the word's length.
export const cleanWords = (captions: RawCaption[]): { words: Word[]; usedDtw: boolean } => {
  const usedDtw = captions.some((c) => c.timestampMs !== null);
  const words: Word[] = [];
  for (const [k, c] of captions.entries()) {
    const text = c.text.trim();
    if (!text || /^\[.*\]$/.test(text) || /^\(.*\)$/.test(text)) continue;
    const hasWord = tokenize(text).length > 0;
    const continues = (k > 0 && !c.text.startsWith(" ")) || !hasWord;
    const prev = words[words.length - 1];
    if (prev && continues) {
      prev.text += text;
    } else if (hasWord) {
      const at = usedDtw && c.timestampMs !== null ? Math.max(0, c.timestampMs - DTW_SHIFT_MS) : c.startMs;
      words.push({ text, startMs: at, endMs: usedDtw ? at : c.endMs });
    }
  }
  // Whisper sometimes wraps a sentence in quotes; captions should not show them.
  for (const w of words) w.text = w.text.replace(/["“”]/g, "");
  // Keep starts strictly increasing (DTW can tie), then derive ends.
  for (let k = 1; k < words.length; k++) {
    words[k].startMs = Math.max(words[k].startMs, words[k - 1].startMs + 1);
  }
  words.forEach((w, k) => {
    const next = words[k + 1]?.startMs ?? Infinity;
    const end = usedDtw ? w.startMs + wordMaxMs(w.text) : w.endMs;
    w.endMs = Math.max(w.startMs + 1, Math.min(end, next));
  });
  return { words, usedDtw };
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
