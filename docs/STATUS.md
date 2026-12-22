# Status
Last updated: 2026-12-22
Done:
- Steps 1-3 (skeleton, Title + Bullets, validate/render scripts).
- ADR 7: whisper.cpp 1.9.2 + base.en via @remotion/install-whisper-cpp works under App Control.
- Step 4: `npm run captions` -> words.json (DTW word times); scene timing from narration alignment (ADR 8); Bullets reveal when spoken; word-highlighted Captions.tsx; stale words.json and narration mismatches fail validation naming the scene.
Working: `npm run captions -- demo && npm run validate -- demo && npm run render:draft -- demo` -> out/demo-draft.mp4 (h264 1280x720 @ 30 fps, AAC, 20.2 s). Verified with a Windows TTS test voice (`npm run test-voice -- demo --force`).
Checks: 7/7 spot-checked frames show the spoken word highlighted; bullets appear on "decouples"/"absorbs"/"retries"; all scenes within narration + 1 s.
Broken or fragile:
- Only verified on a TTS voice; a real recording (breaths, "um", varied pace) is untested.
- Word end times are estimates (next word start, capped by length).
- Caption pages can break mid-sentence ("on the queue, and the").
- Frame 0 of title scenes is blank (fade-in).
- Preview reads props once; restart it after editing scenes.json.
- whisper.cpp pinned at 1.9.2 (later releases lack the Windows zip the installer uses).
Next step: Step 5, Code, Image and 2D Chart scenes, and the 60-90 s "What is a message queue?" demo.
Render times: draft 720p, 20.2 s video: 36.1 s. Draft 720p, 12 s video: 63 s (incl. one-off Chrome download). Full 1080p: not yet run. Transcribe 20 s of audio: ~6 s.
Decisions needing Kapil: Record projects/demo/voice.mp3 once the step 5 script is final (re-run npm run captions after).
