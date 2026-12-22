// Two-column (split) scene (ADR 18).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scenesFileSchema, type SplitPanel, type SplitScene } from "../src/schema";
import { splitCues } from "../src/split";
import type { SceneWord } from "../src/timing";

const at = (spec: string): SceneWord[] =>
  spec.split(/\s+/).map((p) => {
    const [text, f] = p.split("@");
    return { text, fromFrame: Number(f), toFrame: Number(f) + 8 };
  });
const panel = (p: Partial<SplitPanel>): SplitPanel => ({ tone: "neutral", ...p });
const split = (left: Partial<SplitPanel>, right: Partial<SplitPanel>): SplitScene => ({
  id: "s", type: "split", narration: "x", left: panel(left), right: panel(right), divider: "line",
});

describe("splitCues", () => {
  const scene = split(
    { title: "Happy path", items: ["Handle the message", "Acknowledge it"] },
    { title: "Crash before ack", items: ["Message delivered again"] },
  );
  const words = at(
    "The@0 consumer@10 handles@20 each@30 message@40 and@50 then@55 acknowledges@60 it.@80 If@100 it@105 crashes@110 before@120 the@130 acknowledgement,@140 the@160 queue@165 delivers@170 the@180 message@185 again.@190",
  );

  test("the left panel is on screen from the start", () => {
    assert.equal(splitCues(scene, words, 240, 30).left.panel, 0);
  });

  test("items appear on their spoken words, left then right", () => {
    const c = splitCues(scene, words, 240, 30);
    assert.deepEqual(c.left.items, [16, 56]);
    assert.ok(c.right.items[0] > c.left.items[1]);
  });

  test("the right panel appears with its title, when the title is spoken", () => {
    const c = splitCues(scene, words, 240, 30);
    assert.equal(c.right.panel, 106); // "crashes" at 110, minus 4 frames
    assert.equal(c.right.title, c.right.panel);
  });

  test("a panel without a title appears with its first item", () => {
    const c = splitCues(split({ items: ["Handle the message"] }, { items: ["Retries later"] }), at("handle@20 retries@90"), 200, 30);
    assert.equal(c.right.panel, c.right.items[0]);
    assert.equal(c.right.title, null);
  });

  test("an untitled image panel still gets a slot after the left panel's items", () => {
    const c = splitCues(split({ items: ["Handle the message"] }, { image: "a.svg" }), at("handle@20"), 300, 30);
    assert.ok(c.right.panel > c.left.items[0] && c.right.panel < 300);
  });
});

describe("split validation", () => {
  const file = (scene: object) => ({ title: "t", scenes: [{ id: "s", type: "split", narration: "x", ...scene }] });
  const errors = (scene: object) => {
    const r = scenesFileSchema.safeParse(file(scene));
    return r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
  };

  test("a valid split parses, with defaults", () => {
    const r = scenesFileSchema.parse(file({ left: { items: ["a"] }, right: { image: "x.svg", tone: "bad" } }));
    const s = r.scenes[0] as SplitScene;
    assert.equal(s.divider, "line");
    assert.equal(s.left.tone, "neutral");
  });

  test("a panel needs exactly one of items or image", () => {
    assert.ok(errors({ left: { title: "Only a title" }, right: { items: ["a"] } }).some((m) => m.includes("exactly one")));
    assert.ok(errors({ left: { items: ["a"], image: "x.svg" }, right: { items: ["a"] } }).some((m) => m.includes("exactly one")));
  });

  test("panel images must be relative image files", () => {
    assert.ok(errors({ left: { image: "../secret.png" }, right: { items: ["a"] } }).length > 0);
    assert.ok(errors({ left: { image: "notes.txt" }, right: { items: ["a"] } }).length > 0);
  });

  test("at most 6 items per panel", () => {
    assert.ok(errors({ left: { items: ["1", "2", "3", "4", "5", "6", "7"] }, right: { items: ["a"] } }).length > 0);
  });
});
