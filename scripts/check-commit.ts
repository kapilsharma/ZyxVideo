// Pre-commit privacy check for the public repo (ADR 24). Run by .githooks/pre-commit.
// Checks the *staged* version of every added or changed file against scripts/commit-guard.ts.
// Personal words come from .private-words (gitignored); your git email is always included.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { checkStaged, isBinary, parseWords, type StagedFile } from "./commit-guard";

const ROOT = path.resolve(import.meta.dirname, "..");
const git = (args: string[]) => execFileSync("git", args, { cwd: ROOT, maxBuffer: 256 * 1024 * 1024 });

const names = git(["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"])
  .toString("utf8")
  .split("\0")
  .filter(Boolean);

const files: StagedFile[] = names.map((p) => {
  const blob = git(["show", `:${p}`]);
  return { path: p, size: blob.length, text: isBinary(blob) ? null : blob.toString("utf8") };
});

const wordsFile = path.join(ROOT, ".private-words");
const words = fs.existsSync(wordsFile) ? parseWords(fs.readFileSync(wordsFile, "utf8")) : [];
try {
  const email = git(["config", "user.email"]).toString("utf8").trim();
  if (email) words.push(email);
} catch {
  // no email configured
}

const problems = checkStaged(files, words);
if (problems.length === 0) process.exit(0);

console.error("\n✖ Commit blocked by the privacy check (this repo is public):\n");
for (const p of problems) console.error(`  ${p.path}: ${p.reason}`);
console.error(
  "\nUnstage with: git restore --staged <file>. Personal words are listed in .private-words." +
    "\nIf you are sure this is fine, change the file or .private-words; do not bypass the check.\n",
);
process.exit(1);
