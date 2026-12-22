// Chart axis scale helpers (shared by 2D and 3D charts).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { axisTicks, fmt, niceMax } from "../src/chart-scale";

describe("niceMax", () => {
  test("rounds up to 1, 1.5, 2, 2.5 or 5 x 10^n", () => {
    assert.deepEqual([1200, 14200, 7, 90, 260, 1000, 3].map(niceMax), [1500, 15000, 10, 100, 500, 1000, 5]);
  });
  test("zero or negative data still gives an axis", () => {
    assert.equal(niceMax(0), 1);
  });
});

describe("axisTicks", () => {
  test("round steps, 3 to 5 intervals", () => {
    assert.deepEqual(axisTicks(1500), [0, 500, 1000, 1500]);
    assert.deepEqual(axisTicks(15000), [0, 5000, 10000, 15000]);
    assert.deepEqual(axisTicks(10), [0, 2, 4, 6, 8, 10]);
  });
});

describe("fmt", () => {
  test("thousands as k, small numbers with one decimal", () => {
    assert.equal(fmt(1200), "1.2k");
    assert.equal(fmt(800), "800");
    assert.equal(fmt(2.5), "2.5");
    assert.equal(fmt(6), "6");
  });
});
