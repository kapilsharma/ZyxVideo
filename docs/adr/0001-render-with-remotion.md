# ADR 1: Render with Remotion (React + TypeScript)

Status: Accepted (2026-12-20)

## Context
We need video as code that Claude Code can write and edit reliably, preview in a browser, and render to MP4 locally on Windows.

## Decision
Use Remotion 4 (React + TypeScript) for all rendering.

## Consequences
- Claude writes React components well; preview runs in Remotion Studio.
- Remotion bundles Chrome Headless Shell and FFmpeg; both are proven to run under the machine's App Control policy.
- License: free for individuals and small teams. Confirm current terms before any commercial use.
