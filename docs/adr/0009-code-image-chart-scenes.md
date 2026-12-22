# ADR 9: Code, image and chart scene types; no new dependencies

Status: Accepted (2026-12-22)

## Context
Phase 1 (F2) needs `code`, `image` and 2D `chart` scenes in addition to `title` and `bullets`. CLAUDE.md requires an ADR for any schema change and says to keep dependencies minimal.

## Decision
`src/schema.ts` gains three scene types. Every scene still has `id`, `type` and `narration`, and none has a duration.

| Type | Required | Optional |
|------|----------|----------|
| `code` | `language` (enum: ts, tsx, js, jsx, python, php, java, go, sql, json, bash, text), `code` | `heading`, `highlightLines` (1-based; each must exist) |
| `image` | `src`: a relative .png/.jpg/.webp/.svg path inside the project folder (must exist) | `heading` |
| `chart` | `kind` (`bar` or `line`), `data[]` of `{label, value}` (a line chart needs ≥ 2 points) | `heading`, `unit` |

Implementation choices:
- **Syntax highlighting is a ~100-line regex highlighter** (`src/scenes/highlight.ts`), not Prism or Shiki. It handles keywords, strings, comments, numbers, calls and types, which is enough for slide-sized snippets, with zero dependencies. The font size shrinks to fit long lines or many lines.
- **Charts are plain SVG** (`src/scenes/Chart.tsx`) with a "nice" y-axis. Bars grow and lines draw in.
- **Images** are served from the project folder through `staticFile()` (public dir = `projects/`).
- Content scenes share a `SceneHeading` component.

## Consequences
- Adding a scene type is one schema entry, one component, one `case` in `src/scenes/index.tsx` (TypeScript enforces it) and one demo sample.
- The highlighter will mis-colour unusual syntax (multi-line strings and block comments across lines). Swap in a real highlighter if snippets grow.
- `language` is an enum, so a typo fails validation instead of silently rendering plain text.
