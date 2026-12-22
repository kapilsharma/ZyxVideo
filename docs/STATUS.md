# Status
Last updated: 2026-12-22
Done: Phase 1, steps 1-7.
- Pipeline: scenes.json + voice -> captions (whisper.cpp DTW) -> validate (narration alignment) -> render (Remotion).
- Five scene types (title, bullets, code, image, chart bar/line); word-highlighted captions showing the script text.
- Demo "What is a message queue?" (9 scenes) rendered with Kapil's own recording.
- ADRs 1-12; README with install, usage, architecture, what works, what is fragile, what to build next.
Working (real voice, 76.5 s):
  npm run captions -- demo        (~33 s)
  npm run validate -- demo        (9/9 scenes matched, no padding warnings)
  npm run render:draft -- demo    -> out/demo-draft.mp4 1280x720 (~100 s)
  npm run render -- demo          -> out/demo.mp4 (ffprobe: h264 1920x1080 @ 30/1, AAC 48 kHz stereo, 76.50 s, 6.5 MB)
Acceptance checks: all 5 pass (validate; 1080p/30 fps/audio by ffprobe; 5/5 caption spot checks; every scene <= narration + 1 s; render time recorded).
Correction loop: 1 round (captions from script text, ADR 10). Kapil: "looks fine".
Silence trimming (F6, ADR 13): on for the demo (`"trimSilence": {"maxPauseMs": 500}`): 6 cuts, 1.6 s removed, video 74.94 s, longest pause 547 ms, caption sync unchanged. On a slow TTS recording: 90.0 s -> 74.8 s, padding warnings 7 -> 0.
Caption polish (ADR 14): own line splitting (<= 42 chars, balanced, breaks at sentences/pauses/commas, no single-word lines) and optional `captions` settings (enabled, position, fontSize, maxChars). Demo: 34 lines, longest 42, 0 single-word lines. Top position verified on a still.
Transitions (F7, ADR 15): optional fade/slide, per project and per scene; overlap after each boundary so scene timing is unchanged (demo total still 74.93 s). Demo: fade everywhere, slide into s6.
Flow diagram scene (ADR 16): nodes appear as named, arrows draw once both ends are up (or on their label), packets loop. Demo s2 is now a flow (Producer 6.6 s, Queue 8.1 s, Consumer 9.1 s, "receive" arrow on "receives" 9.7 s) + s2b image (diagram-offline.svg), same recording.
Comparison table scene (ADR 17): header first, rows on their spoken label, ✓/✗ coloured, highlighted column. Demo s3 is now "Direct call vs queue" (rows at 17.2 / 18.8 / 20.8 s).
Split scene (ADR 18): two panels (items or image), tones, optional VS badge; items on cue. Demo s7 is now "Happy path vs Crash before ack". Fixed a bug present since step 4: the caption band inset never applied (AbsoluteFill height 100%), so scenes were laid out behind captions; all scenes now sit above the band.
Flow extras (ADR 19): curved arrows (auto for two-way pairs, or "bend") and path highlights on a spoken cue. Demo s2 has a curved receive/ack pair and highlights queue -> consumer on "own pace". Trimmed audio is now AAC (.m4a). Cost review for 10-minute videos: in claude/features.md and CLAUDE.md (frame-check budget).
Faster iteration (ADR 20): `npm run preview` reloads itself on project changes (keeps the last good preview on errors); `--scene <id>` renders one scene (s3: 21 s vs ~100 s full draft). docs/cost.md documents 10-minute costs.
Visual checks (ADR 21): `npm run test:visual` renders 11 fixture frames in one pass and compares pixels with tests/visual/reference (0.01% threshold); catches the old caption-band bug (11/11 fail) and a changed ✓ colour (1/11 fail).
Phase 3 (ADR 22): drawn 3D bar charts (`chart3d`), no libraries: shaded bars, rows grow on their spoken names, optional camera swing, collision-free labels. Demo s5 is now a 3D "Consumers vs Backlog" chart. Visual checks: 12 frames. Latest 1080p render: 197.6 s for 74.9 s.
Tests: `npm test`: 204 unit tests (timing, caption timing, caption lines, cleanWords, cues, trim, transitions), mutation-checked.
Broken or fragile: see README "What is fragile" (visual references are machine-specific (fonts, Chrome); whisper.cpp pinned 1.9.2 + folder workaround; DTW needs --no-flash-attn; regex highlighter; Windows fonts; blank frame 0 on titles).
Next step: Real video projects (system design series). Phases 1-3 closed; personal tutorial written (localdocs/TUTORIAL.md, local only). Go/no-go: continue (2026-12-22).
Render times: 1080p 76.5 s real-voice demo: 145 s. 720p draft 76.5 s: 100-109 s. 1080p 84 s TTS demo: 295 s. 720p draft 84 s TTS: 172-238 s. Transcribe 76 s real voice: 33 s.
Decisions needing Kapil: go/no-go.
