// Theme colours (issue #3).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scenesFileSchema } from "../src/schema";
import { contrastRatio, darkTheme, lightTheme, resolveTheme, themeWarnings, withAlpha } from "../src/theme";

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

describe("resolveTheme", () => {
  test("no theme setting gives the original dark look", () => {
    assert.deepEqual(resolveTheme(undefined), darkTheme);
    assert.deepEqual(resolveTheme({ preset: "dark", colors: {} }), darkTheme);
  });

  test("the light preset", () => {
    assert.deepEqual(resolveTheme({ preset: "light", colors: {} }), lightTheme);
  });

  test("an own colour replaces the preset's", () => {
    const t = resolveTheme({ preset: "dark", colors: { background: "#000000", good: "#00ff00" } });
    assert.equal(t.background, "#000000");
    assert.equal(t.good, "#00ff00");
    assert.equal(t.text, darkTheme.text);
  });

  test("a new accent also colours service boxes, the spoken caption word and the first chart row", () => {
    const t = resolveTheme({ preset: "dark", colors: { accent: "#f59e0b" } });
    assert.equal(t.accent, "#f59e0b");
    assert.equal(t.flowKinds.service, "#f59e0b");
    assert.equal(t.captionActive, "#f59e0b");
    assert.deepEqual(t.palette, ["#f59e0b", ...darkTheme.palette.slice(1)]);
    assert.equal(t.flowKinds.queue, darkTheme.flowKinds.queue);
  });

  test("a new muted also colours external boxes", () => {
    assert.equal(resolveTheme({ preset: "dark", colors: { muted: "#888888" } }).flowKinds.external, "#888888");
  });

  test("an own palette wins over the accent for chart rows", () => {
    const t = resolveTheme({ preset: "dark", colors: { accent: "#f59e0b" }, palette: ["#111111", "#222222"] });
    assert.deepEqual(t.palette, ["#111111", "#222222"]);
  });

  test("captions stay light text on a dark box in the light preset", () => {
    assert.ok(contrastRatio(lightTheme.captionText, "#0f172a") > 7);
  });
});

describe("theme setting in scenes.json", () => {
  const file = (theme: unknown) => ({ title: "T", theme, scenes: [{ id: "s1", type: "title", text: "Hi", narration: "Hi" }] });

  test("accepts a preset, colours and a palette", () => {
    const r = scenesFileSchema.safeParse(file({ preset: "light", colors: { accent: "#F59E0B" }, palette: ["#38bdf8"] }));
    assert.ok(r.success);
    assert.equal(r.data.theme?.preset, "light");
  });

  test("defaults: dark preset, no colours; no theme at all is fine", () => {
    const r = scenesFileSchema.parse(file({}));
    assert.deepEqual(r.theme, { preset: "dark", colors: {} });
    assert.equal(scenesFileSchema.parse({ ...file(undefined), theme: undefined }).theme, undefined);
  });

  test("refuses colours that are not #rrggbb, unknown presets, and an empty palette", () => {
    for (const bad of [{ colors: { accent: "orange" } }, { colors: { accent: "#fff" } }, { preset: "neon" }, { palette: [] }]) {
      assert.equal(scenesFileSchema.safeParse(file(bad)).success, false, JSON.stringify(bad));
    }
  });
});

describe("contrast warnings", () => {
  test("contrastRatio: 21 for black on white, 1 for the same colour", () => {
    assert.equal(contrastRatio("#000000", "#ffffff").toFixed(0), "21");
    assert.equal(contrastRatio("#38bdf8", "#38bdf8"), 1);
  });

  test("both presets read well: no warnings", () => {
    assert.deepEqual(themeWarnings(darkTheme), []);
    assert.deepEqual(themeWarnings(lightTheme), []);
  });

  test("text too close to the background is reported with the numbers", () => {
    const w = themeWarnings(resolveTheme({ preset: "dark", colors: { text: "#1e293b" } }));
    assert.ok(w.some((m) => m.startsWith("theme: text #1e293b on background #0f172a")), w.join("\n"));
  });

  test("a light background in the dark preset flags the light text and accents", () => {
    const w = themeWarnings(resolveTheme({ preset: "dark", colors: { background: "#ffffff" } }));
    assert.ok(w.some((m) => m.includes("text #f8fafc on background")));
    assert.ok(w.some((m) => m.includes("good")));
  });
});
