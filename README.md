# ZyxVideo: video pipeline

Turns `projects/<name>/scenes.json` plus a voice recording into `out/<name>.mp4` (1080p, 30 fps, H.264) with word-synced burned-in captions. It uses [Remotion](https://www.remotion.dev/) (React + TypeScript) and a local [whisper.cpp](https://github.com/ggml-org/whisper.cpp). Everything runs locally, with no API keys.

> Phase 1 is complete: a one-day experiment built with Claude Code. See [What works](#what-works), [What is fragile](#what-is-fragile) and [What to build next](#what-to-build-next). Current state: `docs/STATUS.md`. Design decisions: `docs/adr/`. Cost of long videos: `docs/cost.md`.

## Install

Needs Node 20.19+, 22.13+ or 24+. Developed on Windows 11.

```bash
npm install
```

On first use, `npm run captions` downloads whisper.cpp 1.9.2 (~20 MB) and the `base.en` model (~142 MB) into `whisper.cpp/`, and the first render downloads Chrome Headless Shell. ffmpeg and ffprobe come with Remotion.

## Usage

```bash
npm run captions -- demo       # projects/demo/voice.mp3 -> words.json (word timestamps)
npm run validate -- demo       # checks scenes.json and prints the timeline derived from speech
npm run render:draft -- demo   # out/demo-draft.mp4 at 1280x720 (fast)
npm run render:draft -- demo --scene s3   # just one scene (or s3,s5), with audio: seconds, not minutes
npm run render -- demo         # out/demo.mp4 at 1920x1080
npm run render -- demo --format portrait   # out/demo-portrait.mp4 at 1080x1920 (Shorts, Reels); works with render:draft, preview, validate
npm run preview -- demo        # Remotion Studio in the browser; reloads itself when scenes.json, words.json, the voice or images change
npm test                       # unit tests for timing, captions and cues (no Whisper, no render)
npm run test:visual            # renders 12 check frames of a fixture in landscape and portrait (24) and compares them with reference images
```

A project is a folder: `projects/<name>/` with `scenes.json`, the voice file, any images, and the generated `words.json`. Re-run `captions` after every new recording; `validate` refuses a stale `words.json`.

**`projects/` is not in git**: your videos (scripts, recordings, `words.json`) stay on your machine. A sample project is in `examples/demo/`. To try it, copy it to `projects/demo/`, then record its `script.md` as `projects/demo/voice.mp3` (any quiet room; a phone or headset mic beats a laptop mic), or create a test voice with the built-in Windows voice:

```bash
cp -r examples/demo projects/demo
npm run test-voice -- demo     # TEST ONLY: Windows TTS reads the narrations into voice.mp3
npm run captions -- demo
```

## Privacy

This repository is public; your videos are not. `projects/` (scripts, recordings, `words.json`) is gitignored and can be its own private git repository for backup. A pre-commit check (enabled by `npm install`) refuses commits that add private folders, audio or video files, files over 1 MB, or any word listed in a gitignored `.private-words` file (see `.private-words.example`), plus your git email. Details: ADR 24.

## Scene file

```json
{
  "title": "What is a message queue?",
  "fps": 30,
  "voice": "voice.mp3",
  "scenes": [
    { "id": "s1", "type": "title", "text": "What is a message queue?", "narration": "What is a message queue? ..." }
  ]
}
```

Optional: `"trimSilence": { "maxPauseMs": 500 }` shortens every pause in the recording to at most 500 ms in the video. The recording itself is not changed; a trimmed copy (AAC) is written at render time. Add `"thresholdDb": -30` for a noisy room.

Optional: `"format": "portrait"` makes the video 1080x1920 for Shorts, Reels and LinkedIn (default `"landscape"`, 1920x1080). The `--format` flag overrides it, so one project can be rendered both ways. In portrait, flow diagrams run top to bottom, split panels stack, and content and captions stay clear of the platforms' buttons. `validate` warns when code or a table would be too small to read. Details: ADR 25.

Optional: `"theme": { "preset": "light", "colors": { "accent": "#f59e0b" }, "palette": ["#0284c7", "#9333ea"] }` changes the colours. Presets `dark` (default) and `light`; `colors` overrides background, surface, text, muted, accent, good or bad (`#rrggbb`); `palette` sets the chart row colours. Single items can have their own `"color"` too: a 3D chart row, a 2D chart or one of its bars, a flow box, a split panel. Captions stay light on dark. `validate` warns about colour pairs that are hard to read. Details: ADR 27.

In VS Code, `scenes.json` files under `projects/` and `examples/` get autocomplete, hover help, a ready-made snippet per scene type (type `{` inside `"scenes"`) and squiggles for typos or wrong values. The schema is generated from `src/schema.ts`: after changing it, run `npm run schema`. Cross-field checks (duplicate ids, missing nodes) still come from `npm run validate`. Details: ADR 26.

Optional: `"captions": { "position": "top", "fontSize": 44, "maxChars": 36 }` changes where captions appear, their size and the longest line (defaults: bottom, 52, 42). `"enabled": false` turns them off.

Optional: `"transition": { "type": "fade", "durationMs": 400 }` adds a fade (or `"slide"`) between scenes; without it, scenes cut. A scene can override how it enters with `"transition": "slide"` (or `"fade"`, `"none"`). Scene timing is unchanged.

Each scene has an `id`, a `type` and the `narration` spoken during it. **There are no durations.** Each scene starts and ends where its narration is heard in the recording. Narration must match what is said; small slips are fine. Captions show the narration text, timed to the recording, so Whisper's mishearings never reach the screen.

| Type | Required | Optional |
|------|----------|----------|
| `title` | `text` | `subtitle` |
| `bullets` | `heading`, `items[]` | (each item appears when one of its words is spoken) |
| `code` | `language` (ts, tsx, js, jsx, python, php, java, go, sql, json, bash, text), `code` | `heading`, `highlightLines` (1-based) |
| `image` | `src` (.png/.jpg/.webp/.svg in the project folder) | `heading` |
| `chart` | `kind` (`bar` or `line`), `data[]` of `{label, value}` | `heading`, `unit` |
| `chart3d` | `categories[]` (2–12), `series[]` of `{name, values[]}` (1–4 rows) | `heading`, `unit`, `camera` (`fixed` or `swing`) |
| `flow` | `nodes[]` of `{id, label}` (2–8) | `heading`, `edges[]` of `{from, to, label, bend}`, node `sublabel`, `kind` (service, queue, database, client, external), `col`/`row`, `packets`, `highlights[]` of `{path, cue}` |

| `table` | `columns[]` (2–4), `rows[][]` (1–7, one cell per column) | `heading`, `highlightColumn` (0-based) |

| `split` | `left` and `right` panels, each with `items[]` or `image` | `heading`, panel `title` and `tone` (neutral, good, bad), `divider` (`line` or `vs`) |

A `split` scene puts two panels side by side (happy path vs failure, before vs after); titles and items appear as they are spoken.

A `table` scene compares options: the header shows first, then each row appears when its first cell is spoken; cells that are just ✓ or ✗ turn green or red.

A `flow` scene is an animated diagram: each box appears when its label is spoken, arrows draw themselves once both ends are visible (or on their label), then small packets travel along them. Arrows in both directions between two nodes curve apart automatically (`bend` sets a curve by hand), and a highlight lights up a path when its `cue` is spoken while the rest dims.

`examples/demo` uses every type ("What is a message queue?", ~76 s with a real recording).

## Architecture

- **Transcribe:** `npm run captions` runs a local whisper.cpp with DTW word timing and writes the voice's words with timestamps to `words.json`.
- **Time:** `src/timing.ts` aligns all narration text against the heard words in one pass (edit distance), which gives every scene's start and end frame and a time for every script word.
- **Render:** Remotion renders `src/Video.tsx` (one `<Sequence>` per scene in `src/scenes/*`, word-highlighted captions, the voice track) from a props file written by `scripts/*`.

The contract is `src/schema.ts` (Zod). Adding a scene type takes a schema entry, a component in `src/scenes/`, a `case` in `src/scenes/index.tsx` (TypeScript enforces it) and a demo sample.

### Decisions (docs/adr)
| # | Decision |
|---|----------|
| 1 | Render with Remotion |
| 2 | scenes.json validated by a Zod schema |
| 3 | Timing comes from Whisper word timestamps |
| 4 | Own voice first, local TTS optional |
| 5 | Claude Code orchestrates through CLAUDE.md and npm scripts |
| 6 | No third-party footage |
| 7 | whisper.cpp 1.9.2 via @remotion/install-whisper-cpp |
| 8 | Scene timing by aligning narration to DTW word times |
| 9 | Code, image and chart scenes with no new dependencies |
| 10 | Captions show the script text, timed by the recording |
| 11 | Tooling and render conventions for Windows |
| 12 | Recordings stay local; Windows TTS for test voices only |
| 13 | Silence trimming by measured silence, applied at render time |
| 14 | Own caption line splitting and caption settings |
| 15 | Scene transitions as an overlap after the boundary |
| 16 | Animated flow diagram scene |
| 17 | Comparison table scene |
| 18 | Two-column (split) scene; caption band layout fix |
| 19 | Curved arrows and path highlighting in flow diagrams |
| 20 | Faster iteration: live preview and per-scene drafts |
| 21 | Render-level visual checks |
| 22 | Drawn 3D bar charts (phase 3) |
| 23 | All of `projects/` stays local; sample in `examples/demo/` |
| 24 | Pre-commit privacy check; `projects/` as a private repository |
| 25 | Portrait output format for mobile (`format`, `--format`) |
| 26 | JSON Schema for editing scenes.json in VS Code (`npm run schema`) |
| 27 | Project colours: `theme` setting with dark and light presets |

## What works

Verified on 2026-12-22 on the target machine (Windows 11, 4 cores, 16 GB RAM) with a real 76 s recording:

- One command per stage, no hand-typed durations: `captions` → `validate` → `render:draft` / `render`.
- `out/demo.mp4`: H.264 1920x1080 at 30 fps with AAC audio (checked with ffprobe). Full 1080p render: 145 s for the 76.5 s demo (6.5 MB); 720p draft: ~100 s; transcription: ~33 s.
- Transitions (optional): fade or slide between scenes, per project or per scene, without moving any scene off its speech timing.
- Silence trimming (optional): long pauses are shortened to a set maximum, and captions stay in sync. A slow-paced 90 s recording became 74.8 s, with 16.4 s of pauses removed.
- Scene timing follows the speech: after each pause, the first word lands within ~0.1 s of the real speech onset (checked against ffmpeg silence detection). Every scene is within narration + 1 s.
- Captions highlight the word being spoken (5/5 frames spot-checked) and show the script's spelling, not Whisper's mishearings. Lines are balanced, at most 42 characters, break at sentence ends, pauses and commas, and never leave a single word alone.
- Bullets appear as each item is spoken.
- Portrait 1080x1920 for mobile (2026-12-23): the 74.9 s demo renders as a 720x1280 draft in 94 s, from the same project with `--format portrait`. Landscape output is pixel-identical to before.
- Nine scene types: title, bullets, code (syntax highlighting, highlighted lines), image (own PNG/SVG), chart (bar and line), an animated flow diagram (boxes on cue, self-drawing arrows, moving packets), a comparison table (rows on cue, ✓/✗ marks, highlighted column), a two-column split (two panels, items on cue), and a drawn 3D bar chart (rows grow as they are named, optional camera swing).
- Colours (2026-12-23): dark (original) and light presets, own colours and chart palette per project, contrast warnings.
- Editing help in VS Code (2026-12-23): autocomplete, hover help, scene snippets and typo squiggles for scenes.json, from a JSON Schema generated from the Zod contract.
- Clear errors: schema problems and narration that is not in the recording name the scene and field; a re-recorded voice with an old `words.json` is refused.
- Runs under Windows App Control: whisper.cpp, Chrome Headless Shell and ffmpeg all work, with no global installs beyond Node.

## What is fragile

- **Visual checks use this machine's fonts and Chrome:** `npm run test:visual` references must be regenerated (`-- --update`) on another OS or after a Remotion upgrade.
- **Unit tests cover the timing logic** (292 unit tests: alignment, scene boundaries, caption timing and line splitting, Whisper clean-up, bullet cues, silence trimming, transitions, flow diagrams, tables, split panels, scene layout, output formats and readability, per-scene ranges, 3D charts, PNG comparison, the editor JSON Schema, theme colours and contrast). Scene components are covered by `npm run test:visual` (12 reference frames per format, plus the light preset: 39 in all; ADR 21, 25, 27).
- **whisper.cpp is pinned to 1.9.2** and needs a folder workaround (`Release/` → `build/bin/`). Later releases do not ship the Windows zip the installer expects (ADR 7).
- **DTW timing depends on `--no-flash-attn`.** Without it, word times can be off by 1.5 s. The transcribe script warns if DTW is missing.
- **Narration must match the recording:** at least 50% of each scene's words. Ad-libs are not shown in captions (ADR 10).
- **The syntax highlighter is regex-based:** multi-line strings and block comments are not handled.
- **Silence trimming depends on the noise threshold:** in a noisy room, set `thresholdDb` higher or pauses will not be detected. Cuts are hard edits (no crossfade).
- **Fonts are Windows fonts** (Segoe UI, Cascadia Code). Rendering on macOS or Linux falls back to other fonts.
- **Small polish gaps:** captions are a single line and can split a number phrase ("twelve / hundred"), and frame 0 of a title scene is blank (fade-in).
- **Low free RAM:** renders use concurrency 2; do not render and transcribe at the same time.

## What to build next

In priority order:

Nothing scheduled. Parked: an optional bigger Whisper model (`small.en`) for noisy recordings, and a thumbnail generator.
Not planned: filler-word removal (done in Audacity before export).

Parked: background music with ducking (F8). There is no music to use, and any track would need a licence that rules out copyright claims. The design is simple if it is ever wanted: duck the music under speech using the word times in `words.json`.

## License

Remotion is free for individuals and small teams. Check [its license](https://www.remotion.dev/license) before commercial use.
