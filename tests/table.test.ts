// Comparison table scene (ADR 17).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scenesFileSchema, type TableScene } from "../src/schema";
import { cellTone, tableFontSize, tableRowFrames } from "../src/table";
import type { SceneWord } from "../src/timing";

const at = (spec: string): SceneWord[] =>
  spec.split(/\s+/).map((p) => {
    const [text, f] = p.split("@");
    return { text, fromFrame: Number(f), toFrame: Number(f) + 8 };
  });

const table = (rows: string[][], columns = ["", "Direct call", "Queue"]): TableScene => ({
  id: "t", type: "table", narration: "x", columns, rows,
});

describe("cellTone", () => {
  test("check marks are yes, crosses are no", () => {
    assert.equal(cellTone("✓"), "yes");
    assert.equal(cellTone(" ✔ "), "yes");
    assert.equal(cellTone("✗"), "no");
    assert.equal(cellTone("✘"), "no");
  });

  test("anything else is plain text, even if it contains a mark", () => {
    assert.equal(cellTone("Loose"), "plain");
    assert.equal(cellTone("✓ mostly"), "plain");
    assert.equal(cellTone(""), "plain");
  });
});

describe("tableRowFrames", () => {
  const scene = table([
    ["Decouples services", "✗", "✓"],
    ["Absorbs traffic spikes", "✗", "✓"],
    ["Retries failed work", "✗", "✓"],
  ]);

  test("each row appears just before its label is spoken", () => {
    const words = at("It@60 decouples@64 services,@80 it@100 absorbs@104 traffic@120 and@150 retries@160 failed@180");
    assert.deepEqual(tableRowFrames(scene, words, 240, 30), [60, 100, 156]);
  });

  test("rows never mentioned are spread through the scene, in order", () => {
    const r = tableRowFrames(scene, at("nothing@10 here@20"), 300, 30);
    assert.ok(r[0] < r[1] && r[1] < r[2], `${r}`);
  });
});

describe("tableFontSize", () => {
  test("short cells in a small table get the largest size (48)", () => {
    assert.equal(tableFontSize(table([["A", "✓", "✗"]])), 48);
  });

  test("long cells shrink the font so they fit their column", () => {
    const long = tableFontSize(table([["An exceptionally long row label that goes on", "✓", "✗"]]));
    assert.ok(long < 48, `${long}`);
  });

  test("many rows shrink the font", () => {
    const rows = Array.from({ length: 7 }, (_, i) => [`Row ${i}`, "✓", "✗"]);
    assert.ok(tableFontSize(table(rows)) < 48);
  });

  test("never below 26 px", () => {
    assert.ok(tableFontSize(table([["x".repeat(300), "y".repeat(300), "z".repeat(300)]])) >= 26);
  });
});

describe("table validation", () => {
  const file = (scene: object) => ({ title: "t", scenes: [{ id: "s", type: "table", narration: "x", ...scene }] });
  const errors = (scene: object) => {
    const r = scenesFileSchema.safeParse(file(scene));
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };

  test("a valid table parses", () => {
    assert.deepEqual(errors({ columns: ["", "A", "B"], rows: [["x", "✓", "✗"]], highlightColumn: 2 }), []);
  });

  test("a row with the wrong number of cells is rejected, naming the row", () => {
    const e = errors({ columns: ["", "A", "B"], rows: [["x", "✓", "✗"], ["y", "✓"]] });
    assert.ok(e.some((m) => m.includes("row 2 has 2 cells, expected 3")), JSON.stringify(e));
  });

  test("highlightColumn must exist", () => {
    assert.ok(errors({ columns: ["", "A"], rows: [["x", "y"]], highlightColumn: 2 }).some((m) => m.includes("column 2 does not exist")));
  });

  test("2-4 columns and 1-7 rows", () => {
    assert.ok(errors({ columns: ["only"], rows: [["x"]] }).length > 0);
    assert.ok(errors({ columns: ["a", "b", "c", "d", "e"], rows: [["1", "2", "3", "4", "5"]] }).length > 0);
    assert.ok(errors({ columns: ["a", "b"], rows: [] }).length > 0);
    assert.ok(errors({ columns: ["a", "b"], rows: Array.from({ length: 8 }, () => ["1", "2"]) }).length > 0);
  });
});
