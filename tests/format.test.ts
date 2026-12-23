// Output format: landscape or portrait (ADR 25).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { flowSceneSchema, scenesFileSchema, type FlowScene, type TableScene } from "../src/schema";
import { captionBand, captionLineChars, formatSuffix, frameSize, layoutFor, sceneAreaHeight } from "../src/format";
import { layoutNodes } from "../src/flow";
import { sceneAreaStyle } from "../src/layout";
import { tableFontSize } from "../src/table";

const caps = { enabled: true, position: "bottom" as const, fontSize: 52, maxChars: 42 };
const landscape = layoutFor("landscape");
const portrait = layoutFor("portrait");

describe("schema: format", () => {
  const base = { title: "t", scenes: [{ id: "a", type: "title", text: "A", narration: "a" }] };

  test("defaults to landscape", () => {
    assert.equal(scenesFileSchema.parse(base).format, "landscape");
  });

  test("accepts portrait", () => {
    assert.equal(scenesFileSchema.parse({ ...base, format: "portrait" }).format, "portrait");
  });

  test("rejects other shapes", () => {
    assert.equal(scenesFileSchema.safeParse({ ...base, format: "square" }).success, false);
  });
});

describe("frameSize and layoutFor", () => {
  test("landscape is 1920x1080, portrait 1080x1920", () => {
    assert.deepEqual(frameSize("landscape"), { width: 1920, height: 1080 });
    assert.deepEqual(frameSize("portrait"), { width: 1080, height: 1920 });
  });

  test("a missing format (old props file) is landscape", () => {
    assert.deepEqual(frameSize(undefined), { width: 1920, height: 1080 });
  });

  test("landscape keeps the sizes from before formats existed (renders stay identical)", () => {
    assert.equal(landscape.padding, 120);
    assert.equal(landscape.safeTop + landscape.safeBottom, 0);
    assert.deepEqual(landscape.chart, { w: 1600, h: 600 });
    assert.equal(landscape.flowTranspose, false);
    assert.equal(landscape.stackPanels, false);
  });

  test("portrait keeps content inside the frame and clear of the platform UI", () => {
    assert.ok(portrait.safeTop > 0 && portrait.safeBottom > 0);
    assert.ok(portrait.captionGapBottom > portrait.safeBottom, "captions sit above the bottom safe area");
    assert.ok(portrait.captionGapTop > portrait.safeTop, "top captions sit below the top safe area");
    assert.ok(portrait.captionMaxWidth <= portrait.width);
    assert.ok(portrait.flowTranspose && portrait.stackPanels);
  });
});

describe("sceneAreaStyle per format", () => {
  test("landscape: unchanged (band only)", () => {
    assert.deepEqual(sceneAreaStyle(caps, landscape), { bottom: 200, height: "auto" });
    assert.deepEqual(sceneAreaStyle({ ...caps, enabled: false }, landscape), {});
  });

  test("portrait: safe areas on both edges, band added on the caption edge", () => {
    assert.deepEqual(sceneAreaStyle(caps, portrait), { top: 160, bottom: 300 + 200, height: "auto" });
    assert.deepEqual(sceneAreaStyle({ ...caps, position: "top" }, portrait), { top: 160 + 200, bottom: 300, height: "auto" });
  });

  test("portrait without captions still keeps the safe areas", () => {
    assert.deepEqual(sceneAreaStyle({ ...caps, enabled: false }, portrait), { top: 160, bottom: 300, height: "auto" });
  });

  test("sceneAreaHeight matches the style", () => {
    assert.equal(sceneAreaHeight(landscape, caps), 1080 - captionBand(52));
    assert.equal(sceneAreaHeight(portrait, caps), 1920 - 160 - 300 - 200);
    assert.equal(sceneAreaHeight(portrait, { ...caps, enabled: false }), 1920 - 160 - 300);
  });
});

describe("captionLineChars", () => {
  test("landscape at the default font keeps the setting", () => {
    assert.equal(captionLineChars(42, 52, landscape), 42);
  });

  test("portrait caps the line so it fits the narrow caption box", () => {
    const n = captionLineChars(42, 52, portrait);
    assert.ok(n < 42 && n >= 28, `got ${n}`);
    // The capped line fits: characters x average glyph width + box padding.
    assert.ok(n * 52 * 0.55 + 64 <= portrait.captionMaxWidth);
  });

  test("a smaller setting is kept", () => {
    assert.equal(captionLineChars(20, 52, portrait), 20);
  });

  test("a bigger font allows fewer characters", () => {
    assert.ok(captionLineChars(42, 80, portrait) < captionLineChars(42, 52, portrait));
  });

  test("never below 8 characters", () => {
    assert.equal(captionLineChars(42, 96, { ...portrait, captionMaxWidth: 200 }), 8);
  });
});

describe("formatSuffix", () => {
  test("portrait files get -portrait; landscape keeps its old name", () => {
    assert.equal(formatSuffix("portrait"), "-portrait");
    assert.equal(formatSuffix("landscape"), "");
    assert.equal(formatSuffix(undefined), "");
  });
});

describe("flow in portrait (transpose)", () => {
  const nodes = flowSceneSchema.parse({
    id: "f", type: "flow", narration: "x",
    nodes: [{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }],
    edges: [],
  }).nodes as FlowScene["nodes"];

  test("a left-to-right flow runs top to bottom, centred horizontally", () => {
    const { w, h } = portrait.flow;
    const b = layoutNodes(nodes, w, h, true);
    const [a, bb, c] = ["a", "b", "c"].map((id) => b.get(id)!);
    assert.ok(a.cy < bb.cy && bb.cy < c.cy);
    assert.equal(a.cx, w / 2);
    assert.equal(bb.cy, h / 2);
  });

  test("grid columns become rows and rows become columns", () => {
    const grid = [
      { id: "api", label: "API", kind: "service" as const, col: 0, row: 0 },
      { id: "db", label: "DB", kind: "service" as const, col: 0, row: 1 },
      { id: "q", label: "Q", kind: "service" as const, col: 1, row: 0 },
    ];
    const b = layoutNodes(grid, 900, 1100, true);
    // Same column before (col 0) -> same row now.
    assert.equal(b.get("api")!.cy, b.get("db")!.cy);
    assert.ok(b.get("db")!.cx > b.get("api")!.cx);
    // Same row before (row 0) -> same column now, q below api.
    assert.equal(b.get("api")!.cx, b.get("q")!.cx);
    assert.ok(b.get("q")!.cy > b.get("api")!.cy);
  });

  test("without transpose nothing changes", () => {
    assert.deepEqual(layoutNodes(nodes, 1600, 620, false), layoutNodes(nodes));
  });
});

describe("tableFontSize height", () => {
  const table = (rows: string[][]): TableScene => ({
    id: "t", type: "table", narration: "x", columns: ["", "A", "B"], rows,
  });
  const many = Array.from({ length: 8 }, (_, i) => [`Row ${i}`, "✓", "✗"]);

  test("more height allows a bigger font for many rows", () => {
    assert.ok(tableFontSize(table(many), 936, 1000) > tableFontSize(table(many), 936, 640));
  });

  test("the default height is the landscape one", () => {
    assert.equal(tableFontSize(table(many), 1680), tableFontSize(table(many), 1680, 640));
  });
});
