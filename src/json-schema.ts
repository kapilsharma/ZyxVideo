// JSON Schema for editors (issue #2, ADR 26): VS Code reads it to give autocomplete,
// allowed values, hover help, scene snippets and error squiggles while editing scenes.json.
// Generated from the Zod contract in src/schema.ts, so the two cannot drift apart
// (tests/json-schema.test.ts fails while schema/scenes.schema.json is out of date).
// Cross-field rules (superRefine: duplicate ids, missing nodes, row lengths...) cannot be
// expressed in JSON Schema; `npm run validate` still checks those.
import { z } from "zod";
import { scenesFileSchema, type Scene } from "./schema";

export const JSON_SCHEMA_PATH = "schema/scenes.schema.json";

type Json = Record<string, unknown>;

// One ready-made scene per type, offered by VS Code when you type { inside "scenes".
// Placeholders (${1:...}) are VS Code snippet syntax; tests check each one passes the schema.
export const sceneSnippets: { label: string; description: string; body: Json }[] = [
  { label: "title", description: "Big title + subtitle", body: { id: "${1:s1}", type: "title", text: "${2:What is Kafka?}", subtitle: "${3:System design in 90 seconds}", narration: "${4:What you say}" } },
  { label: "bullets", description: "Heading + items appearing on cue", body: { id: "${1:s2}", type: "bullets", heading: "${2:Why}", items: ["${3:First point}", "${4:Second point}"], narration: "${5:What you say, mentioning each item}" } },
  { label: "code", description: "Highlighted code listing", body: { id: "${1:s3}", type: "code", heading: "${2:Example}", language: "${3:ts}", code: "${4:await queue.send(order);}", narration: "${5:What you say}" } },
  { label: "image", description: "Picture from the project folder", body: { id: "${1:s4}", type: "image", heading: "${2:Overview}", src: "${3:diagram.svg}", narration: "${4:What you say}" } },
  { label: "chart", description: "2D bar or line chart", body: { id: "${1:s5}", type: "chart", heading: "${2:Requests per second}", kind: "${3:bar}", unit: "${4:/s}", data: [{ label: "${5:10:00}", value: 200 }, { label: "${6:10:01}", value: 900 }], narration: "${7:What you say}" } },
  { label: "chart3d", description: "Drawn 3D bar chart", body: { id: "${1:s6}", type: "chart3d", heading: "${2:Load}", unit: "${3:k}", categories: ["${4:Mon}", "${5:Tue}"], series: [{ name: "${6:Reads}", values: [3, 5] }], narration: "${7:What you say, naming each row}" } },
  { label: "flow", description: "Boxes and arrows", body: { id: "${1:s7}", type: "flow", heading: "${2:How it flows}", nodes: [{ id: "a", label: "${3:Producer}" }, { id: "b", label: "${4:Queue}", kind: "queue" }], edges: [{ from: "a", to: "b", label: "${5:send}" }], narration: "${6:What you say, naming each box}" } },
  { label: "table", description: "Comparison table", body: { id: "${1:s8}", type: "table", heading: "${2:Compared}", columns: ["", "${3:Option A}", "${4:Option B}"], rows: [["${5:Fast}", "✗", "✓"]], narration: "${6:What you say, naming each row}" } },
  { label: "split", description: "Two panels side by side", body: { id: "${1:s9}", type: "split", heading: "${2:Good vs bad}", divider: "vs", left: { title: "${3:Good}", tone: "good", items: ["${4:Point}"] }, right: { title: "${5:Bad}", tone: "bad", items: ["${6:Point}"] }, narration: "${7:What you say}" } },
];

// Snippet body with placeholders replaced by their default text, as a scene would be saved.
export function snippetScene(body: Json): Scene {
  const filled = JSON.parse(JSON.stringify(body).replace(/\$\{\d+:([^}]*)\}/g, "$1"));
  return filled as Scene;
}

// Every object that lists its fields refuses unknown ones, so a typo ("headng") is underlined.
// Zod itself just drops unknown fields, so this only makes the editor stricter.
function closeObjects(node: unknown): void {
  if (Array.isArray(node)) return node.forEach(closeObjects);
  if (!node || typeof node !== "object") return;
  const obj = node as Json;
  if (obj.type === "object" && obj.properties && obj.additionalProperties === undefined) obj.additionalProperties = false;
  Object.values(obj).forEach(closeObjects);
}

export function scenesJsonSchema(): Json {
  const schema = z.toJSONSchema(scenesFileSchema, {
    // Describe what you write, not what Zod returns: fields with defaults stay optional.
    io: "input",
    target: "draft-7",
    unrepresentable: "any",
  }) as Json;
  closeObjects(schema);
  const props = schema.properties as Json;
  // Allow a "$schema" line, in case someone links the schema from the file itself.
  props.$schema = { type: "string", description: "Optional link to this JSON Schema." };
  (props.scenes as Json).items = { ...((props.scenes as Json).items as Json), defaultSnippets: sceneSnippets };
  return {
    $schema: schema.$schema,
    title: "ZyxVideo scenes.json",
    description: "A ZyxVideo project: settings at the top, then the scenes in order. Generated from src/schema.ts by `npm run schema`.",
    ...schema,
  };
}

// The text written to schema/scenes.schema.json (stable, with a final newline).
export function scenesJsonSchemaText(): string {
  return JSON.stringify(scenesJsonSchema(), null, 2) + "\n";
}
