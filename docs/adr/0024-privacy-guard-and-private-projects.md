# ADR 24: Pre-commit privacy check, and projects/ as a separate private repository

Status: Accepted (2026-12-22)

## Context
This repository is public: a showcase of building a personal tool with AI. The same folder holds personal work (recordings, scripts, notes), so a mistake such as `git add -f`, a personal detail typed into a doc, or a render copied into `examples/` could publish it. `projects/` and `localdocs/` also had no backup at all. Making the repo private was considered and rejected: it loses the showcase, and flipping it public later would expose the whole history.

## Decision
### Pre-commit check (public repo)
- `.githooks/pre-commit` runs `scripts/check-commit.ts` on every commit, Claude's included. It is enabled by `core.hooksPath`, which `npm install` sets through the `prepare` script.
- Rules (`scripts/commit-guard.ts`, pure, unit-tested) on the **staged** version of each added or changed file. A commit is refused if a file:
  - is under `projects/`, `localdocs/`, `claude/`, `handover/`, `out/`, `whisper.cpp/` or `src/generated/` (this also catches `git add -f`);
  - is `.env` or `.private-words`;
  - is audio or video (`.mp3 .m4a .aac .wav .flac .ogg .opus .mp4 .mov .mkv .webm .avi`);
  - is over 1 MB;
  - contains, in text files, any word from `.private-words` (gitignored; one per line; see `.private-words.example`) or the configured `git config user.email`.
- The message names each file and reason, and says how to unstage. The check is not to be bypassed (`--no-verify`); change the file or the word list instead.
- Verified: force-adding `projects/demo/voice.mp3` and committing a doc containing the email username were both refused; normal commits pass.

### Private projects repository
- `projects/` is its own git repository (branch `main`), invisible to the public repo, which ignores the folder (ADR 23). It backs up scripts, scene files, recordings and `words.json`. Trimmed audio (`*.trimmed.*`) and the visual-check fixture (`_visual/`) are ignored there because they can be regenerated.
- The GitHub remote is created and pushed by Kapil (Claude commits locally, never pushes).

## Consequences
- Personal data needs two mistakes to leak: it must be outside the blocked folders and types, and not in the word list.
- Keep `.private-words` up to date (phone number, address, other emails, client names).
- Not covered: personal details in images (PNG text), and words not in the list. Review diffs before pushing.
- After cloning, run `npm install` (or `git config core.hooksPath .githooks`) to activate the check.
