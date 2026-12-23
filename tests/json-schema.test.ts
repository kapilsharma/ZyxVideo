// JSON Schema for VS Code autocomplete (issue #2, ADR 26).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { JSON_SCHEMA_PATH, sceneSnippets, scenesJsonSchema, scenesJsonSchemaText, snippetScene } from "../src/json-schema";
import { sceneSchema, scenesFileSchema } from "../src/schema";

type Json = Record<string, unknown>;

// A small JSON Schema checker for the keywords Zod emits here (no extra dependency).
// Returns the paths that fail; [] means valid.
function check(schema: Json, value: unknown, path = "$"): string[] {
  const errs: string[] = [];
  const fail = (why: string) => errs.push(`${path}: ${why}`);
  if (schema.oneOf) {
    const ok = (schema.oneOf as Json[]).filter((s) => check(s, value, path).length === 0).length;
    if (ok !== 1) fail(`matches ${ok} of oneOf`);
    return errs;
  }
  if ("const" in schema && value !== schema.const) fail(`expected ${JSON.stringify(schema.const)}`);
  if (schema.enum && !(schema.enum as unknown[]).includes(value)) fail(`not one of ${JSON.stringify(schema.enum)}`);
  const t = schema.type;
  if (t === "string") {
    if (typeof value !== "string") return [`${path}: expected string`];
    if (typeof schema.minLength === "number" && value.length < schema.minLength) fail("too short");
    if (typeof schema.pattern === "string" && !new RegExp(schema.pattern, "u").test(value)) fail(`does not match ${schema.pattern}`);
  } else if (t === "number" || t === "integer") {
    if (typeof value !== "number" || (t === "integer" && !Number.isInteger(value))) return [`${path}: expected ${t}`];
    if (typeof schema.minimum === "number" && value < schema.minimum) fail("below minimum");
    if (typeof schema.maximum === "number" && value > schema.maximum) fail("above maximum");
    if (typeof schema.exclusiveMinimum === "number" && value <= schema.exclusiveMinimum) fail("not above exclusiveMinimum");
  } else if (t === "boolean") {
    if (typeof value !== "boolean") fail("expected boolean");
  } else if (t === "array") {
    if (!Array.isArray(value)) return [`${path}: expected array`];
    if (typeof schema.minItems === "number" && value.length < schema.minItems) fail("too few items");
    if (typeof schema.maxItems === "number" && value.length > schema.maxItems) fail("too many items");
    if (schema.items) value.forEach((v, i) => errs.push(...check(schema.items as Json, v, `${path}[${i}]`)));
  } else if (t === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [`${path}: expected object`];
    const obj = value as Json;
    const props = (schema.properties ?? {}) as Record<string, Json>;
    for (const k of (schema.required ?? []) as string[]) if (!(k in obj)) fail(`missing "${k}"`);
    for (const [k, v] of Object.entries(obj)) {
      if (props[k]) errs.push(...check(props[k], v, `${path}.${k}`));
      else if (schema.additionalProperties === false) fail(`unknown field "${k}"`);
    }
  }
  return errs;
}

const schema = scenesJsonSchema();
const demo = JSON.parse(readFileSync("examples/demo/scenes.json", "utf8"));

describe("scenes.json JSON Schema", () => {
  test("the committed file is up to date with src/schema.ts (run: npm run schema)", () => {
    const onDisk = readFileSync(JSON_SCHEMA_PATH, "utf8").replace(/\r\n/g, "\n");
    assert.equal(onDisk, scenesJsonSchemaText());
  });

  test("the demo project passes, and so does a $schema line", () => {
    assert.deepEqual(check(schema, demo), []);
    assert.deepEqual(check(schema, { $schema: "../../schema/scenes.schema.json", ...demo }), []);
  });

  test("only title and scenes are required; settings with defaults stay optional", () => {
    assert.deepEqual(schema.required, ["title", "scenes"]);
    assert.deepEqual(check(schema, { title: "T", scenes: [{ id: "s1", type: "title", text: "Hi", narration: "Hi" }] }), []);
  });

  test("a misspelled field is flagged, in a scene and in the settings", () => {
    const bad = { ...demo, captions: { fontsize: 40 }, scenes: [{ ...demo.scenes[0], subtitel: "x" }] };
    const errs = check(schema, bad);
    assert.ok(errs.some((e) => e.includes('unknown field "fontsize"')), errs.join("\n"));
    assert.ok(errs.some((e) => e.startsWith("$.scenes[0]")), errs.join("\n"));
  });

  test("wrong values are flagged: unknown scene type, enum value, out-of-range number", () => {
    const scene = { id: "s1", type: "title", text: "Hi", narration: "Hi" };
    assert.notDeepEqual(check(schema, { title: "T", scenes: [{ ...scene, type: "slide" }] }), []);
    assert.notDeepEqual(check(schema, { title: "T", format: "square", scenes: [scene] }), []);
    assert.notDeepEqual(check(schema, { title: "T", captions: { fontSize: 200 }, scenes: [scene] }), []);
  });

  test("fields carry hover help", () => {
    const props = schema.properties as Record<string, Json>;
    assert.match(String(props.format.description), /portrait/);
    const scenes = (props.scenes.items as Json).oneOf as Json[];
    for (const s of scenes) {
      const p = s.properties as Record<string, Json>;
      assert.ok(p.type.description, `${JSON.stringify(p.type.const)} has no description`);
      assert.ok(p.narration.description);
    }
  });
});

describe("scene snippets", () => {
  test("one snippet per scene type", () => {
    const types = sceneSchema.options.map((o) => o.shape.type.value).sort();
    assert.deepEqual(sceneSnippets.map((s) => s.body.type).sort(), types);
  });

  test("every snippet, filled in with its defaults, passes Zod and the JSON Schema", () => {
    for (const s of sceneSnippets) {
      const scene = snippetScene(s.body);
      const file = { title: "T", scenes: [scene] };
      const z = scenesFileSchema.safeParse(file);
      assert.ok(z.success, `${s.label}: ${z.success ? "" : z.error.message}`);
      assert.deepEqual(check(schema, file), [], s.label);
    }
  });
});
