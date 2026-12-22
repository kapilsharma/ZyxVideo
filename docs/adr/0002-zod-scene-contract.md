# ADR 2: Scene file is JSON validated by a Zod schema

Status: Accepted (2026-12-20)

## Context
Claude generates scene files and the renderer consumes them. Both need one shared contract.

## Decision
`projects/<name>/scenes.json` is validated by the Zod schema in `src/schema.ts`. `npm run validate -- <name>` runs it.

## Consequences
- Bad input fails fast with a clear error naming the field or scene.
- Adding a field means updating the schema, a component and the demo sample, plus an ADR.
