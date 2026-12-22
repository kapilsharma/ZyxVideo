// Bullet reveal cues and text normalisation.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { revealFrames } from "../src/cues";
import { normalizeToken, tokenize, wordsMatch } from "../src/text";
import type { SceneWord } from "../src/timing";

const at = (spec: string): SceneWord[] =>
  spec.split(/\s+/).map((p) => {
    const [text, f] = p.split("@");
    return { text, fromFrame: Number(f), toFrame: Number(f) + 8 };
  });

describe("revealFrames", () => {
  const items = ["Decouples services", "Absorbs traffic spikes", "Retries failed work"];

  test("each item appears just before (4 frames) its first spoken keyword", () => {
    const words = at("It@60 decouples@64 services,@80 it@100 absorbs@104 traffic@120 and@150 retries@160 failed@180");
    assert.deepEqual(revealFrames(items, words, 240, 30), [60, 100, 156]);
  });

  test("matches word stems (decouple / decouples)", () => {
    assert.deepEqual(revealFrames(["Decouples services"], at("we@10 decouple@40"), 120, 30), [36]);
  });

  test("items appear in order even if a keyword was spoken earlier", () => {
    // "services" is spoken before "retries"; the second item must still come after the first.
    const r = revealFrames(["Retries failed work", "Decouples services"], at("decouples@10 retries@50 services@90"), 120, 30);
    assert.ok(r[1] > r[0], `${r}`);
  });

  test("unmentioned items are spread evenly through the scene", () => {
    const r = revealFrames(["Alpha", "Beta", "Gamma"], at("nothing@10 relevant@20"), 300, 30);
    assert.equal(r.length, 3);
    assert.ok(r[0] >= 12 && r[0] < r[1] && r[1] < r[2] && r[2] <= 300 - 12, `${r}`);
  });

  test("an unmentioned item sits between its mentioned neighbours", () => {
    const r = revealFrames(["Decouples services", "Zebra", "Retries failed work"], at("decouples@30 retries@150"), 240, 30);
    assert.ok(r[0] < r[1] && r[1] < r[2], `${r}`);
  });
});

describe("text normalisation", () => {
  test("normalizeToken: lowercase, no punctuation, small numbers spelled out", () => {
    assert.equal(normalizeToken("Queue,"), "queue");
    assert.equal(normalizeToken("2"), "two");
    assert.equal(normalizeToken("20"), "twenty");
    assert.equal(normalizeToken("200"), "200");
    assert.equal(normalizeToken("queue's"), "queues");
  });

  test("tokenize splits on spaces, hyphens, slashes and arrows", () => {
    assert.deepEqual(tokenize("Producer → Queue/Consumer trade-offs, 2"), ["producer", "queue", "consumer", "trade", "offs", "two"]);
  });

  test("wordsMatch: same, stem, or near-identical", () => {
    assert.ok(wordsMatch("decouple", "decouples"));
    assert.ok(wordsMatch("delivery", "deliveries") || wordsMatch("deliver", "deliveries"));
    assert.ok(!wordsMatch("queue", "spike"));
    assert.ok(!wordsMatch("a", "an"));
  });
});
