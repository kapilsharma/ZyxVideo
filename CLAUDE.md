# Video pipeline (ZyxVideo)

Goal: turn projects/<name>/scenes.json + voice.mp3 into out/<name>.mp4 using Remotion.
Owner: Kapil (solution architect; records his own voice in Audacity on this Windows laptop).

## Start of every session
1. Read docs/STATUS.md (current state, what is waiting on Kapil) and claude/README.md (wiki index).
2. Phases 1-3 are closed. Pick the playbook for the task:
   - Making a video: claude/making-a-video.md.
   - Bug fix or new feature in the tool: claude/developing.md (data flow, file map, workflow, checklists, known traps).
3. Scene types and settings: claude/features.md (Kapil's short version: localdocs/TUTORIAL.md).

## Rules
- The contract is src/schema.ts (Zod). Never change it without adding an ADR in docs/adr/.
- Scene timing comes from words.json (Whisper). Never hardcode durations.
- Local and open-source only. No paid APIs, no downloading third-party video.
- Keep dependencies minimal. Ask before adding any new one.
- Every scene type needs: a component in src/scenes, a schema entry, a sample in examples/demo (tracked copy of the demo; keep projects/demo in step), and a check in tests/visual/fixture.ts.
- projects/ is gitignored: Kapil's video projects (scripts, recordings, words.json) never go to the public repo.
- Every change needs a GitHub issue (create one if missing). Commit messages follow Conventional Commits 1.0.0 with the issue as scope: <type>(#<issue>): <summary>, e.g. feat(#2): autocomplete in VS Code; type is feat, fix, docs, style, refactor, perf, test, build, ci, chore or revert.
- The repo is public. Commit locally; do not push (Kapil pushes himself). Never bypass the pre-commit privacy check (--no-verify); if it blocks a commit, fix the cause (ADR 24).
- projects/ is a separate private git repo (Kapil's videos, recordings included). After creating or changing a video project, commit there too (cd projects; git add -A; git commit); Kapil pushes it.
- Windows 11 is the target machine. Prefer Node scripts over shell scripts. Pass render props via files, not inline JSON.
- Prefer small, working steps. After a tool change run: npm test && npm run validate -- demo && npm run render:draft -- demo (and npm run test:visual if anything visual changed). For a video: npm run validate -- <name>, then render:draft (or --scene <id>).
- Record every decision taken in chat as a one-line summary in localdocs/decisions.md (newest at the bottom). Architecture-level decisions also get an ADR in docs/adr/.
- When a step or any change (even a one-liner) starts or finishes, update localdocs/phases.md: the phase table, or a row in "Changes after phase 1" with status and commit hash.
- claude/ is Claude's own wiki (gitignored). Read claude/README.md at the start of a session; add pages for gotchas, how-tos and lessons learned, and keep its index current.
- Every major feature gets an entry in claude/features.md (usage snippet, gotchas, ADR) in the same session, and localdocs/TUTORIAL.md (Kapil's personal tutorial) is updated to match.
- ffmpeg/ffprobe are not on PATH. Use the copies bundled in node_modules/@remotion/compositor-win32-x64-msvc/.
- Do not run a render and Whisper at the same time (low free RAM).

## Commands
- npm run validate -- <name>
- npm run captions -- <name>          (voice -> words.json; re-run after any new recording)
- npm run test-voice -- <name> --force  (TEST ONLY: Windows TTS reads the narrations into voice.mp3)
- npm run preview -- <name>          (Studio; reloads itself on project changes)
- npm run render -- <name>
- npm run render:draft -- <name>
- npm run render:draft -- <name> --scene <id>[,<id>]   (only those scenes; use this to check a fix)
- add --format portrait to render / render:draft / preview / validate for a 1080x1920 mobile video (out/<name>-portrait*.mp4; ADR 25)
- npm test        (292 unit tests; ~3 s, no Whisper or render needed)
- npm run schema  (after changing src/schema.ts: regenerates schema/scenes.schema.json for VS Code autocomplete; ADR 26)
- npm run test:visual [-- --update]   (13 reference frames of a fixture, in landscape, portrait and the light theme = 39; ~70 s; see ADR 21, 25, 27)

## Frame-check budget (Claude tokens)
Each frame read costs about 1.2K tokens; checking every scene of a 10-minute video would be about 300K.
- Use `npm run validate` output first: match %, timings and warnings cost almost nothing.
- For rendering regressions, use `npm run test:visual` (pixel comparison, no tokens) instead of reading frames; read only the `.diff.png` of a failing check.
- Read frames only for: scene types or settings that changed, scenes with a warning or match below 80%, and up to 5 caption spot checks.
- Long videos (over 3 minutes): at most about 15 frames per review round unless Kapil asks for more. Say which scenes were not looked at.
- After fixing one scene, check it with `--scene <id>` instead of a full draft. See docs/cost.md.

## Definition of done for any change
- `npm run test:visual` passes after any change to scene components, theme, layout, captions or transitions. If the change is intended, run `-- --update`, look at the changed references, and say which ones changed.
- `npm test` passes. A change to src/timing.ts, src/cues.ts, src/text.ts or scripts/clean-words.ts comes with a test.
- Validation passes, the draft render completes, and you describe what you saw in the output frames.
- Update docs/STATUS.md at the end of each session.

## Reference
- docs/STATUS.md: current state. docs/adr/: why things are the way they are (27 ADRs). docs/cost.md: time, size and token costs.
- claude/making-a-video.md: the video workflow, narration rules, scene choice. claude/features.md: every feature with snippets.
- localdocs/TUTORIAL.md: Kapil's own short guide. localdocs/decisions.md: chat decisions. localdocs/phases.md: progress and roadmap.
- examples/demo/: tracked sample project. handover/HANDOVER.md: the original brief.
- handover/, localdocs/, claude/ and projects/ are local only (gitignored); projects/ is a separate private repo.
