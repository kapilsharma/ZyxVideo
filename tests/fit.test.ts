// Content fit and readability warnings per format (ADR 25).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { codeFontSize, maxReadableCodeLine, MIN_READABLE_PX, readabilityWarnings } from "../src/fit";
import { layoutFor } from "../src/format";
import type { CodeScene, Scene, TableScene } from "../src/schema";
import { cellWidthChars, tableFontSize } from "../src/table";
import { project } from "./helpers";

const landscape = layoutFor("landscape");
const portrait = layoutFor("portrait");
const line = (n: number) => "x".repeat(n);
const code = (text: string, heading?: string): CodeScene => ({ id: "c", type: "code", language: "ts", code: text, narration: "n", heading });
const chart3d = (n: number): Scene => ({
  id: "d", type: "chart3d", narration: "n", camera: "fixed",
  categories: Array.from({ length: n }, (_, i) => `c${i}`), series: [{ name: "s", values: Array<number>(n).fill(1) }],
} as Scene);

describe("codeFontSize", () => {
  test("short code is capped at 46 px", () => {
    assert.equal(codeFontSize(code("a = 1"), landscape), 46);
  });

  test("the same long line is smaller in portrait", () => {
    const c = code(line(59));
    assert.ok(codeFontSize(c, portrait) < codeFontSize(c, landscape));
  });

  test("many lines shrink it by height", () => {
    const many = code(Array(30).fill("a").join("\n"));
    assert.ok(codeFontSize(many, landscape) < 20);
  });

  test("a heading leaves less height", () => {
    const tall = Array(14).fill("a").join("\n");
    assert.ok(codeFontSize(code(tall, "H"), landscape) < codeFontSize(code(tall), landscape));
  });

  test("maxReadableCodeLine is the longest line that still reaches the readable size", () => {
    const n = maxReadableCodeLine("a", portrait);
    assert.ok(codeFontSize(code(line(n)), portrait) >= MIN_READABLE_PX);
    assert.ok(codeFontSize(code(line(n + 1)), portrait) < MIN_READABLE_PX);
  });
});

describe("table cells wrap in portrait", () => {
  test("one line: the whole cell counts", () => {
    assert.equal(cellWidthChars("Absorbs traffic spikes"), 22);
  });

  test("two lines: half the cell, but at least the longest word", () => {
    assert.equal(cellWidthChars("Absorbs traffic spikes", 2), 11);
    assert.equal(cellWidthChars("Decentralisation ok", 2), 16);
  });

  test("wrapping gives a narrow table a bigger font", () => {
    const t: TableScene = {
      id: "t", type: "table", narration: "n", columns: ["", "Direct call", "Queue"],
      rows: [["Decouples services", "✗", "✓"], ["Absorbs traffic spikes", "✗", "✓"], ["Retries failed work", "✗", "✓"]],
    };
    assert.ok(tableFontSize(t, 936, 1000, 2) > tableFontSize(t, 936, 1000, 1));
    assert.ok(tableFontSize(t, 936, 1000, 2) >= MIN_READABLE_PX);
  });

  test("extra lines need more height per row", () => {
    const rows = Array.from({ length: 6 }, (_, i) => [`r${i}`, "a"]);
    const t: TableScene = { id: "t", type: "table", narration: "n", columns: ["", "A"], rows };
    assert.ok(tableFontSize(t, 936, 640, 2) < tableFontSize(t, 936, 640, 1));
  });
});

describe("readabilityWarnings", () => {
  test("long code lines warn in portrait, not in landscape", () => {
    const spec = project(code(line(59)));
    assert.equal(readabilityWarnings(spec, landscape).length, 0);
    const w = readabilityWarnings(spec, portrait);
    assert.equal(w.length, 1);
    assert.match(w[0], /scene "c" \(code\).*59 characters/);
  });

  test("a wide table warns when its text hits the minimum", () => {
    const long = "Supercalifragilisticexpialidocious";
    const t: Scene = { id: "t", type: "table", narration: "n", columns: ["", "A", "B", "C"], rows: [[long, long, long, long]] };
    assert.match(readabilityWarnings(project(t), portrait)[0], /scene "t" \(table\).*minimum/);
  });

  test("a typical comparison table reads fine in portrait because its cells wrap", () => {
    const t: Scene = {
      id: "t", type: "table", narration: "n", columns: ["", "Direct call", "Queue"],
      rows: [["Decouples services", "✗", "✓"], ["Absorbs traffic spikes", "✗", "✓"], ["Retries failed work", "✗", "✓"]],
    };
    assert.deepEqual(readabilityWarnings(project(t), portrait), []);
  });

  test("3D charts with more than 5 categories warn in portrait only", () => {
    assert.equal(readabilityWarnings(project(chart3d(5)), portrait).length, 0);
    assert.equal(readabilityWarnings(project(chart3d(6)), portrait).length, 1);
    assert.equal(readabilityWarnings(project(chart3d(9)), landscape).length, 0);
  });
});
