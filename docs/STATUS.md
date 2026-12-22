# Status
Last updated: 2026-12-22
Done: Step 1 (CLAUDE.md, skeleton, ADRs 1-6). Step 2 plan approved. Step 3 skeleton: schema.ts (title, bullets), validate, render, render:draft, preview, make-tone scripts; Root/Video; Title and Bullets scenes; 3-scene demo with a placeholder sine-tone voice.mp3.
Working: `npm run validate -- demo` and `npm run render:draft -- demo` -> out/demo-draft.mp4 (h264 1280x720 @ 30 fps, AAC audio, 12.0 s).
Broken or fragile:
- Scene timing is a fixed 4 s placeholder in src/timing.ts (replaced in step 4).
- Bullets reveal evenly across the scene, not when spoken (step 4).
- Frame 0 of every title scene is blank background (fade-in starts from 0 opacity).
- Whisper under App Control still untested.
- Preview reads props once; restart it after editing scenes.json.
Next step: Step 4, audio timing: test @remotion/install-whisper-cpp under App Control, transcribe.ts -> words.json, narration matching, Captions.tsx, ADR 7.
Render times: draft 720p 12 s video: 63 s (first run, includes a one-off Chrome Headless Shell download). Full 1080p: not yet run.
Decisions needing Kapil: Record projects/demo/voice.mp3 reading the three narrations in order (step 4 needs real speech).
