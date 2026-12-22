# ZyxVideo: video pipeline

Turns `projects/<name>/scenes.json` plus a voice recording into `out/<name>.mp4` (1080p, 30 fps, H.264) with word-synced burned-in captions. It uses [Remotion](https://www.remotion.dev/) (React + TypeScript) and a local [whisper.cpp](https://github.com/ggml-org/whisper.cpp). Everything runs locally, with no API keys.

> Phase 1 (work in progress). See `docs/STATUS.md` for the current state and `docs/adr/` for design decisions.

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
npm run render -- demo         # out/demo.mp4 at 1920x1080
npm run preview -- demo        # Remotion Studio in the browser
```

A project is a folder: `projects/<name>/` with `scenes.json`, the voice file, any images, and the generated `words.json`. Re-run `captions` after every new recording; `validate` refuses a stale `words.json`.

**Voice recordings are not in git** (`projects/*/voice.*` and `words.json` are gitignored). To render the demo from a fresh clone, record `projects/demo/script.md` as `projects/demo/voice.mp3` (any quiet room; a phone or headset mic beats a laptop mic). Or create a test voice with the built-in Windows voice:

```bash
npm run test-voice -- demo     # TEST ONLY: Windows TTS reads the narrations into voice.mp3
npm run captions -- demo
```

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

Each scene has an `id`, a `type` and the `narration` spoken during it. **There are no durations.** Each scene starts and ends where its narration is heard in the recording. Narration must match what is said; small slips are fine. Captions show the narration text, timed to the recording, so Whisper's mishearings never reach the screen.

| Type | Required | Optional |
|------|----------|----------|
| `title` | `text` | `subtitle` |
| `bullets` | `heading`, `items[]` | (each item appears when one of its words is spoken) |
| `code` | `language` (ts, tsx, js, jsx, python, php, java, go, sql, json, bash, text), `code` | `heading`, `highlightLines` (1-based) |
| `image` | `src` (.png/.jpg/.webp/.svg in the project folder) | `heading` |
| `chart` | `kind` (`bar` or `line`), `data[]` of `{label, value}` | `heading`, `unit` |

`projects/demo` uses every type ("What is a message queue?", ~76 s with a real recording).

## Architecture

1. `npm run captions`: whisper.cpp (DTW word timing) turns the voice into `words.json`.
2. `src/timing.ts` aligns the narration with those words to get scene start and end frames and a time for every script word. `scripts/*` pass the scenes and timeline to Remotion through a props file.
3. Remotion renders `src/Video.tsx`: one `<Sequence>` per scene (`src/scenes/*`), plus `src/captions/Captions.tsx` and the voice track.

The contract is `src/schema.ts` (Zod). Decisions are in `docs/adr/`.

## License

Remotion is free for individuals and small teams. Check [its license](https://www.remotion.dev/license) before commercial use.
