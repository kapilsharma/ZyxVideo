# Cost of making a video

What a video costs in machine time, disk space and Claude tokens, measured on the target laptop (HP Pavilion x360, Windows 11, 4 cores, 16 GB RAM) on 2026-12-22. The 10-minute figures are scaled up from the 75-second demo and from a synthetic 10-minute project (the demo's scenes repeated 8 times: 80 scenes, 1,528 words).

## Summary for a 10-minute video

| Item | Cost | Depends on features? |
|---|---|---|
| Transcription (`npm run captions`) | about 4–5 min | No |
| Draft render, 720p (`npm run render:draft`) | about 12–15 min | No |
| Final render, 1080p (`npm run render`) | about 20–35 min | No |
| Final video file | about 55–60 MB (H.264, ~750 kbit/s) | No |
| Trimmed voice copy (only with `trimSilence`) | about 19 MB, local, gitignored | Only exists if trimming is on |
| Claude: writing `scenes.json` (80 scenes) | about 8–10K tokens | Slightly (see below) |
| Claude: inspecting frames | about 1.2K tokens per frame | No, but it is the largest cost |

The optional features (transitions, flow diagrams, tables, split panels, silence trimming, caption settings) did not change render time or file size measurably: the same 75-second draft rendered in about 100 s before them and 91–115 s after. Render time is set by Chrome drawing each frame, not by what is drawn.

## Measurements

### Machine time
| Step | 75 s demo | Scaled to 10 min |
|---|---|---|
| Transcription (whisper.cpp `base.en`, DTW) | 33 s | ~4–5 min |
| Narration alignment and scene timing | under 0.1 s | 1.4 s (measured) |
| Caption line splitting | under 0.01 s | 6 ms (measured) |
| Silence trimming (cuts) | under 0.01 s | 2 ms (measured) |
| Draft render, 720p | 91–115 s | ~12–15 min |
| Final render, 1080p | 145–295 s | ~20–35 min |

Render times vary with what else the laptop is doing; free RAM was as low as 2 GB. Renders use 2 parallel browser tabs.

### Disk
| File | 75 s demo | 10 min | In git? |
|---|---|---|---|
| `out/<name>.mp4` (1080p) | 7.1 MB | ~55–60 MB | No (`out/` is ignored) |
| `out/<name>-draft.mp4` (720p) | ~5 MB | ~40 MB | No |
| Recording (`voice.mp3`) | 0.8 MB | ~6–10 MB | No (ADR 12) |
| Trimmed copy (`voice.trimmed.m4a`, AAC 256 kbit/s) | 2.4 MB | ~19 MB | No |
| `words.json` | 13 KB | ~100 KB | No |
| `scenes.json` | 4 KB | ~28 KB | Yes |
| Props passed to the renderer | 25 KB | 181 KB | No |
| Whisper binaries and model (one-off) | 162 MB | same | No |

The trimmed copy used to be uncompressed WAV (~110 MB per 10 min). It is now AAC, which is transparent at 256 kbit/s; Remotion's bundled ffmpeg cannot write FLAC.

### Claude tokens
| Work | Tokens |
|---|---|
| Writing one scene in `scenes.json` | title ~60, bullets ~80, table ~100, flow or split ~130 (≈ 215–460 characters) |
| Writing `scenes.json` for 80 scenes | ~8–10K |
| Reading `npm run validate` output for 80 scenes | ~2K |
| Inspecting one 720p frame | ~1.2K |
| Inspecting 3 frames per scene, 80 scenes | ~300K |

Richer scene types cost about 1.5 times a bullet scene to write. Over a whole video that is a few thousand tokens. Looking at rendered frames is what costs real budget.

## Keeping cost down

1. **Check with `validate` before looking at frames.** It shows every scene's timing, match % and warnings for a couple of thousand tokens.
2. **Spot-check frames only where something changed or looks wrong.** `CLAUDE.md` sets a frame-check budget: changed scene types or settings, scenes with warnings or a match below 80%, and up to 5 caption checks. Long videos: at most about 15 frames per review round unless asked.
3. **Iterate on drafts, render 1080p once at the end.** A draft takes about 60% of the final render time.
4. **Turn features off if you don't need them.** All are opt-in in `scenes.json`:
   `trimSilence`, `transition`, `captions` (`enabled: false`), flow `packets: false`, table `highlightColumn`, split `divider`.
5. **Don't run Whisper and a render at the same time.** Free RAM is tight; both slow down.

## Re-measuring
- Render time and size: the render scripts print both (`✔ … rendered in Ns`), and `ffprobe` gives the bitrate.
- Node-side costs: build a synthetic long project by repeating the demo's scenes and shifting `words.json` times, then time `buildTimeline`, `paginate` and `computeCuts`.
- Update this file when the machine, Remotion version or render settings change.
