# ADR 5: Claude Code orchestrates through CLAUDE.md and npm scripts

Status: Accepted (2026-12-20)

## Decision
No custom agent code. Claude Code edits JSON and templates and runs npm scripts, steered by `CLAUDE.md`.

## Consequences
- Quality depends on how clear `CLAUDE.md` is.
- Chat decisions are summarised in `localdocs/decisions.md`.
