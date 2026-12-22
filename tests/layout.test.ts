// Scene area around captions (regression test for the AbsoluteFill height bug).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { sceneAreaStyle } from "../src/layout";

const caps = { enabled: true, position: "bottom" as const, fontSize: 52, maxChars: 42 };

describe("sceneAreaStyle", () => {
  test("bottom captions reserve 200 px at the bottom", () => {
    assert.equal(sceneAreaStyle(caps).bottom, 200);
  });

  test("always sets height auto, or AbsoluteFill's height 100% cancels the inset", () => {
    assert.equal(sceneAreaStyle(caps).height, "auto");
    assert.equal(sceneAreaStyle({ ...caps, position: "top" }).height, "auto");
  });

  test("top captions reserve the band at the top instead", () => {
    const s = sceneAreaStyle({ ...caps, position: "top" });
    assert.equal(s.top, 200);
    assert.equal(s.bottom, undefined);
  });

  test("the band scales with the caption font size", () => {
    assert.equal(sceneAreaStyle({ ...caps, fontSize: 78 }).bottom, 300);
  });

  test("no band when captions are off", () => {
    assert.deepEqual(sceneAreaStyle({ ...caps, enabled: false }), {});
  });
});
