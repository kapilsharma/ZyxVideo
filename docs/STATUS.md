# Status
Last updated: 2026-12-22
Done:
- Steps 1-5. All five scene types (title, bullets, code, image, chart bar/line), schema in ADR 9.
- Demo "What is a message queue?": 9 scenes, 84.1 s, every type at least once (projects/demo/script.md).
- Timing from Whisper DTW + narration alignment (ADR 8); word-highlighted captions that break at sentence ends.
Working: `npm run captions -- demo && npm run validate -- demo && npm run render:draft -- demo` -> out/demo-draft.mp4 (h264 1280x720 @ 30 fps, AAC, 84.08 s). Verified with the Windows TTS test voice.
Checks: one frame per scene reviewed; captions highlight the spoken word in 9/9; code highlight lines and chart axes correct.
Broken or fragile:
- Only verified on a TTS voice; a real recording is untested.
- Scene s6 is 1.12 s longer than its narration (pause in the test voice): a warning, just over the 1 s limit.
- Regex highlighter: multi-line strings/comments are not handled.
- Frame 0 of title scenes is blank (fade-in).
- Preview reads props once; restart after editing scenes.json.
- whisper.cpp pinned at 1.9.2.
Next step: Step 6, correction loop: waiting for Kapil's recording and his notes on out/demo.mp4.
Render times: draft 720p, 84 s demo: 172-238 s. Draft 720p, 20 s: 36 s. Full 1080p, 84 s demo: 295 s (out/demo.mp4, ffprobe: h264 1920x1080 @ 30/1, AAC 48 kHz stereo, 84.08 s, 6.9 MB). Transcribe 84 s of audio: 67 s.
Decisions needing Kapil: Record projects/demo/voice.mp3 from projects/demo/script.md, then run npm run captions -- demo.
