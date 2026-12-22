// npm run test-voice -- <name> [--force]
// TEST ONLY (Windows): reads every scene's narration with the built-in Windows voice
// (System.Speech, no download) and writes it as the project's voice file, so timing and
// captions can be built before a real recording exists. Real videos use Kapil's recording.
// Never overwrites an existing voice file unless --force is given.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { FFMPEG, OUT_DIR, ROOT, fail, hasFlag, loadProject, projectNameFromArgs, run } from "./lib";

if (process.platform !== "win32") fail("test-voice uses Windows System.Speech and only runs on Windows.");

const project = loadProject(projectNameFromArgs(), { requireVoice: false });
if (fs.existsSync(project.voicePath) && !hasFlag("--force")) {
  fail(`${path.relative(ROOT, project.voicePath)} already exists. Use --force to replace it.`);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const textFile = path.join(OUT_DIR, `${project.name}.tts.json`);
const wav = path.join(OUT_DIR, `${project.name}.tts.wav`);
fs.writeFileSync(textFile, JSON.stringify(project.spec.scenes.map((s) => s.narration)));

// Paths go in through environment variables, text through a file: no quoting problems.
const ps = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$lines = Get-Content -Raw -Encoding UTF8 $env:TTS_TEXT | ConvertFrom-Json
$p = New-Object System.Speech.Synthesis.PromptBuilder
$p.AppendBreak([TimeSpan]::FromMilliseconds(300))
foreach ($l in $lines) { $p.AppendText($l); $p.AppendBreak([TimeSpan]::FromMilliseconds(150)) }
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.Rate = 0
$s.SetOutputToWaveFile($env:TTS_WAV)
$s.Speak($p)
$s.Dispose()
`;
const res = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], {
  env: { ...process.env, TTS_TEXT: textFile, TTS_WAV: wav },
  encoding: "utf8",
});
if (res.status !== 0) fail(`Windows TTS failed:\n${res.stderr || res.stdout}`);

run(FFMPEG, ["-y", "-hide_banner", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "128k", project.voicePath]);
fs.rmSync(wav, { force: true });
fs.rmSync(textFile, { force: true });
console.log(`✔ Wrote TEST voice (Windows TTS) to ${path.relative(ROOT, project.voicePath)}`);
console.log(`  Next: npm run captions -- ${project.name}`);
