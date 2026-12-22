# Status
Last updated: 2026-12-22
Done:
- Steps 1-5. All five scene types (title, bullets, code, image, chart bar/line), schema in ADR 9.
- Demo "What is a message queue?": 9 scenes, 84.1 s, every type at least once (projects/demo/script.md).
- Timing from Whisper DTW + narration alignment (ADR 8); word-highlighted captions that break at sentence ends.
Working: `npm run captions -- demo && npm run validate -- demo && npm run render:draft -- demo` -> out/demo-draft.mp4 (h264 1280x720 @ 30 fps, AAC, 76.50 s) with **Kapil's own recording** (Audacity, 75.9 s). All 9 scenes match (78-100%), no padding warnings.
Correction loop round 1 (step 6): captions now show the script text timed by the recording (ADR 10), because base.en misheard "trade-offs", "depth", "Queues" and "twelve hundred"; voice and words.json kept local (gitignored); misheard last words now count toward their scene.
Checks: real voice: timing within ~0.1 s of pauses (silencedetect); 5/5 spot-checked frames show the right script word highlighted; bullets reveal on their spoken words.
Broken or fragile:
- A caption line can hold a single word ("work.") when the pause before it is long.
- A fresh clone has no voice; you must record one or use `npm run test-voice`.
- Regex highlighter: multi-line strings/comments are not handled.
- Frame 0 of title scenes is blank (fade-in).
- Preview reads props once; restart after editing scenes.json.
- whisper.cpp pinned at 1.9.2.
Next step: Step 6, correction loop: Kapil watches out/demo-draft.mp4 and sends notes with timestamps.
Render times: draft 720p, 76.5 s real-voice demo: 100-109 s. Draft 720p, 84 s TTS demo: 172-238 s. Draft 720p, 20 s: 36 s. Full 1080p, 84 s demo: 295 s (out/demo.mp4, ffprobe: h264 1920x1080 @ 30/1, AAC 48 kHz stereo, 84.08 s, 6.9 MB). Transcribe: 84 s TTS 67 s; 76 s real voice 33 s.
Decisions needing Kapil: Notes on the draft (round 2), or OK to move to step 7 wrap-up.
