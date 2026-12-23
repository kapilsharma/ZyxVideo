// npm run schema: write schema/scenes.schema.json from src/schema.ts (issue #2, ADR 26).
// Run it after any change to src/schema.ts; `npm test` fails while the file is out of date.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { JSON_SCHEMA_PATH, scenesJsonSchemaText } from "../src/json-schema";

const out = resolve(JSON_SCHEMA_PATH);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, scenesJsonSchemaText());
console.log(`✔ wrote ${JSON_SCHEMA_PATH}`);
