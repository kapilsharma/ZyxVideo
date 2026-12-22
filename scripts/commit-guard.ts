// Privacy rules for commits to the public repo (ADR 24). Pure, unit-tested in
// tests/commit-guard.test.ts. scripts/check-commit.ts feeds it the staged files.

export type StagedFile = {
  path: string; // repo-relative, forward slashes
  size: number; // bytes
  text: string | null; // content if it is text, null for binary files
};

export type Problem = { path: string; reason: string };

// Folders that hold personal or generated material and must never be committed.
export const BLOCKED_FOLDERS = ["projects/", "localdocs/", "claude/", "handover/", "out/", "whisper.cpp/", "src/generated/"];

// Media files are recordings or renders; they never belong in the public repo.
export const BLOCKED_EXTENSIONS = [".mp3", ".m4a", ".aac", ".wav", ".flac", ".ogg", ".opus", ".mp4", ".mov", ".mkv", ".webm", ".avi"];

export const BLOCKED_FILES = [".env", ".private-words"];

export const MAX_BYTES = 1024 * 1024;

const lower = (s: string) => s.toLowerCase();

// Personal words from .private-words: one per line, # for comments, blank lines ignored.
export const parseWords = (fileText: string): string[] =>
  fileText
    .split(/\r?\n/)
    .map((l) => l.replace(/#.*/, "").trim())
    .filter((l) => l.length >= 3);

export const checkStaged = (files: StagedFile[], words: string[]): Problem[] => {
  const problems: Problem[] = [];
  const needles = [...new Set(words.map(lower))];
  for (const f of files) {
    const p = lower(f.path);
    const name = p.split("/").pop() ?? p;
    const folder = BLOCKED_FOLDERS.find((d) => p.startsWith(d));
    if (folder) problems.push({ path: f.path, reason: `files in ${folder} are private or generated and never go into this public repo` });
    if (BLOCKED_FILES.includes(name)) problems.push({ path: f.path, reason: `${name} is private` });
    const ext = BLOCKED_EXTENSIONS.find((e) => p.endsWith(e));
    if (ext) problems.push({ path: f.path, reason: `${ext} files (recordings, renders) never go into this public repo` });
    if (f.size > MAX_BYTES) problems.push({ path: f.path, reason: `${(f.size / 1024 / 1024).toFixed(1)} MB is over the 1 MB limit` });
    if (f.text !== null && needles.length) {
      const body = lower(f.text);
      for (const w of needles) {
        const at = body.indexOf(w);
        if (at >= 0) {
          const line = body.slice(0, at).split("\n").length;
          problems.push({ path: f.path, reason: `contains a word from .private-words (line ${line})` });
        }
      }
    }
  }
  return problems;
};

// A file is treated as binary if its first 8 KB contain a NUL byte.
export const isBinary = (buf: Buffer): boolean => buf.subarray(0, 8192).includes(0);
