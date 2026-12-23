# Status
Last updated: 2026-12-23

## Where things stand
- **Phases 1-3 closed.** Go/no-go: continue. Roadmap: phase 3 ✅ → personal tutorial ✅ → **real video projects (next)**.
- Pipeline: `scenes.json` + voice → `npm run captions` (whisper.cpp, DTW word times) → `npm run validate` (narration alignment, ADR 8) → `npm run render` / `render:draft` (Remotion). Captions show the script text, timed by the recording (ADR 10).
- **9 scene types**: title, bullets, code, image, chart (bar or line), chart3d, flow (curves, highlights), table, split. Settings: `format` (landscape / portrait), `theme` (dark / light, own colours; per-item `color`), `trimSilence`, `transition`, `captions`. Reference: `claude/features.md`.
- **Portrait (issue #1, ADR 25)**: `--format portrait` (or `"format": "portrait"`) renders 1080x1920 for Shorts, Reels and LinkedIn from the same project → `out/<name>-portrait.mp4`. Validate warns about scenes too small to read in portrait (long code lines, 3D charts with more than 5 categories).
- Issues are tracked on GitHub (`gh issue view <n> --json title,body,comments`; the plain form errors).
- Iteration: `npm run preview` (live reload), `render:draft -- <name> --scene <id>`.
- Editing: VS Code autocomplete, hover help, scene snippets and typo squiggles for scenes.json (issue #2, ADR 26; `npm run schema` after changing src/schema.ts).
- Quality: 292 unit tests (`npm test`), 39 visual reference frames (13 checks in landscape, portrait and the light theme, `npm run test:visual`), pre-commit privacy check (ADR 24).
- Demo: `examples/demo` (tracked sample) = `projects/demo` (local, with Kapil's recording): "What is a message queue?", 10 scenes, 74.9 s, every scene type.

## Voice and publishing
- Kapil records every narration himself; no voice cloning (decided 2026-12-23). The Windows TTS voice is for tests only.
- YouTube "AI use" disclosure: **No** for a normal video (own voice, code-drawn animations, Whisper captions; disclosure covers realistic AI media). **Yes** if a TTS/cloned voice or realistic AI images are ever used. Details: localdocs/TUTORIAL.md section 6.

## Measured (HP laptop, see docs/cost.md)
1080p render of the 74.9 s demo: 145-198 s; 720p draft ~100 s; one scene ~20 s; transcription of 76 s: 33 s. 10-minute video: ~20-35 min final, ~12-15 min draft, ~55-60 MB.

## Repos
- Public: github.com/kapilsharma/ZyxVideo. `projects/`, `localdocs/`, `claude/`, `handover/` are gitignored. Claude commits locally; Kapil pushes.
- Private: `projects/` is its own git repo (first commit ddd376c: demo with recording). Remote not created yet.

## Waiting on Kapil
- **Issue #1 (portrait)**: look at `out/demo-portrait-draft.mp4`, then close the issue (or say what to change: safe-area sizes, font sizes). The demo warns for s5 (7 categories) and s6 (59-character code lines).
- **Review 33 generated scripts** (status "Script (to check)" in `projects/README.md`, which lists all videos with category, scenes, words, length and status). Edit `script.md` and keep `scenes.json` narration identical. Slide previews exist for the first 8 (`out/previews/index.html`); the other 25 wait until the portrait-format work in `src/` is committed (build with `node claude/tools/previews.mjs <names>`, ~2.5 min each, sequential).
- **Record `projects/rate-limiting/voice.mp3`** (script: `projects/rate-limiting/script.md`). It currently holds the Windows TTS test voice; the dry-run draft is `out/rate-limiting-draft.mp4` (84.4 s). After recording: `npm run captions -- rate-limiting`, validate, draft.
- Push the public repo (3 commits ahead: b9bbdbd, 891603a, 37b00be, plus later docs commits).
- Create the private GitHub repo for `projects/` and push (commands in localdocs/decisions.md / chat: `gh repo create kapilsharma/ZyxVideo-projects --private --source . --remote origin --push` from `projects/`).
- Add personal words (phone, address, other emails) to `.private-words`.
- Decide whether `localdocs/` and `claude/` get a private backup too.

## Fragile
Visual references are machine-specific (fonts, Chrome); whisper.cpp pinned at 1.9.2 with a folder workaround; DTW needs `--no-flash-attn`; regex code highlighter; Windows fonts; frame 0 of title scenes is blank (fade-in). Full list: README "What is fragile".

## Next step
First real video in progress: rate-limiting (waiting on the recording). Then more real videos (system design series) following `claude/making-a-video.md`. History of how we got here: `localdocs/phases.md` and `docs/adr/`.
