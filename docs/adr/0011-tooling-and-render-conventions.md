# ADR 11: Tooling and render conventions for Windows

Status: Accepted (2026-12-22). Records decisions made during steps 2–5 that had no ADR yet.

## Context
The target machine is Windows 11 with App Control for Business, about 4 cores and as little as ~2 GB of free RAM. Inline JSON loses its quotes on the Windows command line, and downloaded executables can be blocked.

## Decisions
1. **Exact version pins.** `remotion` and every `@remotion/*` package are pinned to the same exact version (4.0.551). React 19.3.1, Zod 4.6.7. **TypeScript 5.9.3, not 7.x**: TS 7 is the native port and was unproven with Remotion on 2026-12-22.
2. **Scripts are TypeScript run by `tsx`.** There are no shell scripts. `scripts/lib.ts` runs the Remotion CLI as `node node_modules/@remotion/cli/remotion-cli.js` (no npx, no shell quoting). Paths use `path.join`.
3. **Props go through a file:** `out/<name>.props.json`, passed with `--props=<file>`.
4. **Projects are Remotion's public dir** (`Config.setPublicDir("projects")`), so assets are `staticFile("<project>/<file>")` and are never copied.
5. **ffmpeg and ffprobe come from Remotion** (`@remotion/compositor-win32-x64-msvc`). Nothing is installed on PATH.
6. **Draft render** = `--scale=2/3` (exactly 1280x720) with CRF 28. **Concurrency 2** for all renders. Never render and run Whisper at the same time.
7. **Zod is not passed to `<Composition schema>`.** Validation happens in the scripts before rendering, which avoids Remotion/Zod 4 compatibility questions and gives errors that name the scene.
8. **No chart or highlighter library** (ADR 9). Dependencies are limited to Remotion, React, Zod and `@remotion/captions` / `@remotion/install-whisper-cpp`, plus dev-only `tsx`, `typescript`, `@types/*`.

## Consequences
- Upgrading Remotion means bumping every `@remotion/*` package together and re-running the acceptance checks.
- The pipeline needs no global installs beyond Node.
- Measured on this machine, a render takes about 1.3–3.5x the video length: 1080p 145 s for a 76.5 s video; 720p drafts 100–238 s (see docs/STATUS.md).
