# ADR 20: Faster iteration: live preview and per-scene drafts

Status: Accepted (2026-12-22)

## Context
After the first draft, most work is small fixes to one or two scenes. A full draft takes 1.3–2 times the video length (12–15 min for a 10-minute video), and `npm run preview` read the project once at start, so every edit to scenes.json meant restarting Remotion Studio.

## Decision
### Per-scene drafts
`npm run render:draft -- <name> --scene s3` (or `--scene s3,s5`, or `--scene=s3`) renders only the frames of those scenes, from the first to the last, with their audio, to `out/<name>-s3-draft.mp4`. It also works with `npm run render` for 1080p. Uses Remotion's `--frames` with a range from `src/frames.ts` (pure, tested). An unknown id fails and lists the valid ones. The demo's s3 renders in 21 s, against ~100 s for the whole draft.

### Live preview
- `npm run preview -- <name>` computes the props (same path as render: validation, timing, trimming) and writes them to `src/generated/preview-props.json` (gitignored). Studio is started **without** `--props`.
- `src/Root.tsx` uses those props as the composition's default props, loaded with webpack's `require.context` (`src/preview-data.ts`). A missing file is simply "no preview", so fresh clones and normal renders (which pass `--props`) still bundle.
- The script watches `projects/<name>/` (scenes.json, words.json, voice, images; debounced 400 ms) and rewrites the file when something changes. Writing a file under `src/` triggers webpack's hot reload, so Studio refreshes by itself (Studio log: "Building… Built in ~0.4 s").
- If a change is invalid (bad JSON, schema error, narration not found, stale words.json), the error is printed and the last good preview stays on screen. `fail()` in `scripts/lib.ts` throws instead of exiting while watching.

## Rejected
- Passing `--props` and restarting Studio on change: slow and loses the open browser state.
- Studio's own file watcher: it tracks Studio's source edits, not external props files.

## Consequences
- Edit scenes.json and save: Studio updates in about a second. Re-recording still needs `npm run captions` (the preview says so).
- `src/generated/` must exist (it holds a `.gitkeep`).
- Verified 2026-12-22: an edit to a heading reached the bundle (a still rendered with no props showed the new heading), an invalid save kept the old preview, and restoring the file updated it again.
