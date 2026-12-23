// Theme colours (issue #3).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { darkTheme, withAlpha } from "../src/theme";

describe("withAlpha", () => {
  test("turns a hex colour into the same colour with transparency", () => {
    assert.equal(withAlpha("#38bdf8", 0.1), "rgba(56, 189, 248, 0.1)");
    assert.equal(withAlpha("#000000", 0), "rgba(0, 0, 0, 0)");
    assert.equal(withAlpha("#FFFFFF", 0.5), "rgba(255, 255, 255, 0.5)");
  });

  test("leaves anything that is not a 6-digit hex colour unchanged", () => {
    assert.equal(withAlpha("rgba(2, 6, 23, 0.78)", 0.5), "rgba(2, 6, 23, 0.78)");
    assert.equal(withAlpha("#abc", 0.5), "#abc");
  });
});

describe("darkTheme", () => {
  test("is the original look: accent leads the chart palette and marks service boxes", () => {
    assert.equal(darkTheme.palette[0], darkTheme.accent);
    assert.equal(darkTheme.flowKinds.service, darkTheme.accent);
    assert.equal(darkTheme.flowKinds.external, darkTheme.muted);
  });
});
