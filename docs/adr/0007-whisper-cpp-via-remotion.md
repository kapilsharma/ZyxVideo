# ADR 7: Local Whisper is whisper.cpp, installed with @remotion/install-whisper-cpp

Status: Accepted (2026-12-22)

## Context
ADR 3 needs word-level timestamps from a local Whisper on Windows 11 with "App Control for Business" enforced. The options were `faster-whisper` (Python), `whisper.cpp`, or Remotion's whisper.cpp integration.

## Decision
- Use `@remotion/install-whisper-cpp` 4.0.551 (pinned to the Remotion version) to download, run and convert output (`installWhisperCpp`, `downloadWhisperModel`, `transcribe`, `toCaptions`).
- whisper.cpp **v1.9.2**: the newest release that still ships `whisper-bin-x64.zip` under its version tag. From v1.9.3, Windows binaries are only published on `bNNNN` build tags, which the installer does not use.
- Model **`base.en`** (142 MB): English-only narration, small memory footprint for a machine with ~2 GB free RAM.
- Binaries and model live in `whisper.cpp/` at the repo root (gitignored).

## Evidence (tested 2026-12-22)
- Download, unzip and running `whisper-cli.exe` all work under the App Control policy.
- About 7 s of 16 kHz speech transcribes in about 3 s, with word-level timestamps via `--dtw`.
- whisper-cli reads WAV and MP3 directly.

## Consequences
- No Python and no second toolchain. Output converts directly to `@remotion/captions` `Caption[]` (a transitive dependency, not a new one).
- **Workaround needed:** the v1.9.2 zip extracts to `whisper.cpp/Release/`, but the helper expects `whisper.cpp/build/bin/whisper-cli.exe` for versions ≥ 1.7.4. Our transcribe script moves `Release/` to `build/bin/` after install. Revisit if Remotion fixes the layout.
- Upgrading whisper.cpp past 1.9.2 needs a different download path. Stay on 1.9.2 unless there is a reason to move.
- Fallback if this ever breaks: `faster-whisper` (needs a Python with CTranslate2 wheels).
