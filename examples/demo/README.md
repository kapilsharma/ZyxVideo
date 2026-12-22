# Example project: "What is a message queue?"

A sample project using every scene type. `projects/` is gitignored (your videos stay
local), so copy this folder there to try it:

```bash
cp -r examples/demo projects/demo                  # or copy the folder in Explorer
npm run test-voice -- demo                         # TEST ONLY: robotic Windows voice; or record projects/demo/voice.mp3
npm run captions -- demo
npm run render:draft -- demo
```

The script to read is `script.md`.
