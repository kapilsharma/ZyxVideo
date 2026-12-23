# ADR 26: JSON Schema for editing scenes.json in VS Code

Status: Accepted (2026-12-23). GitHub issue #2.

## Context
`scenes.json` is meant to be written and edited by hand, but the only references were the tutorial, the demo and `src/schema.ts`. Mistakes (a misspelled field, an unknown scene type, a value out of range) showed up only when `validate`, `preview` or `render` ran. VS Code gives autocomplete, hover help and squiggles for any JSON file that has a JSON Schema.

## Decision
- **Generate the JSON Schema from the Zod contract** with Zod 4's built-in `z.toJSONSchema()` (`src/json-schema.ts`). There is no new dependency and no second hand-written schema to keep in step. `npm run schema` writes `schema/scenes.schema.json`, which is tracked. A unit test fails while that file is out of date with `src/schema.ts`.
- **Input shape** (`io: "input"`): fields with defaults stay optional, as they are when you write the file. Only `title` and `scenes` are required.
- **Hover help** comes from `.describe()` texts on the fields in `src/schema.ts` (contract change: descriptions only, no change to what is accepted).
- **Stricter than Zod on unknown fields:** every object gets `additionalProperties: false`, so a typo such as `"headng"` is underlined. Zod itself still drops unknown fields silently. A `"$schema"` field is allowed at the top.
- **Scene snippets:** `defaultSnippets` on the scene items offers one ready-made scene per type when you type `{` inside `"scenes"`. A test checks that each snippet, filled in with its defaults, passes Zod.
- **Wiring:** `.vscode/settings.json` (tracked) maps the schema to `projects/*/scenes.json` and `examples/*/scenes.json` through `json.schemas`, so project files need no `$schema` line.

## Consequences
- Cross-field rules (`superRefine`: duplicate ids, edges to missing nodes, row lengths, highlight lines past the end) cannot be expressed in JSON Schema. The editor doesn't flag them; `npm run validate` still does.
- After any change to `src/schema.ts`, run `npm run schema` and commit the regenerated file; `npm test` reminds you.
- The tests check the generated schema with a small validator for the keywords Zod emits here, not a full JSON Schema library (no new dependency).
- Works in VS Code and any editor that reads `json.schemas` or a `$schema` line. Other editors need their own mapping.
