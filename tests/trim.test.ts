// Silence trimming (ADR 13).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { applyCuts, computeCuts, keptSegments, mapTime, parseSilences, totalCut } from "../src/trim";
import { heard } from "./helpers";

const opts = { maxPauseMs: 500 };
const sil = (startMs: number, endMs: number) => ({ startMs, endMs });

describe("computeCuts", () => {
  // Speech 0-1000, 3000 ms pause, speech 4000-5000.
  const words = heard("Hello@0 world.@500 Next@4000 line.@4500");

  test("a long pause is shortened to maxPauseMs, keeping half on each side", () => {
    const cuts = computeCuts([sil(1000, 4000)], words, 5000, opts);
    assert.deepEqual(cuts, [{ startMs: 1250, endMs: 3750 }]);
    assert.equal(3000 - totalCut(cuts), 500);
  });

  test("pauses at or under maxPauseMs are left alone", () => {
    assert.deepEqual(computeCuts([sil(1000, 1500), sil(2000, 2300)], words, 5000, opts), []);
  });

  test("leading silence keeps half a pause before the first word", () => {
    const w = heard("Hello@2000 world.@2400");
    assert.deepEqual(computeCuts([sil(0, 2000)], w, 3000, opts), [{ startMs: 0, endMs: 1750 }]);
  });

  test("trailing silence keeps half a pause after the last word", () => {
    const w = heard("Hello@0 world.@300");
    const cuts = computeCuts([sil(900, 4000)], w, 4000, opts);
    assert.deepEqual(cuts, [{ startMs: 1150, endMs: 4000 }]);
  });

  test("never cuts through a word Whisper heard inside a 'silence' (soft speech)", () => {
    // silencedetect thinks 1000-4000 is silent, but Whisper heard "quietly" at 2500.
    const w = heard("Hello@0 world.@500 quietly@2500 Next@4000");
    const cuts = computeCuts([sil(1000, 4000)], w, 5000, opts);
    for (const c of cuts) for (const x of w) assert.ok(x.startMs < c.startMs || x.startMs > c.endMs, `cut ${JSON.stringify(c)} hits ${x.text}`);
    assert.ok(cuts.every((c) => c.endMs <= 2500 - 150));
  });

  test("trusts the measured silence over a word's estimated length", () => {
    // "minutes." (DTW start 500) is estimated to last to 1210, but speech measurably stopped
    // at 760. The cut still keeps half a pause after the measured end.
    const w = heard("Hello@0 minutes.@500 Next@4000");
    assert.ok(w[1].endMs > 1000);
    const [cut] = computeCuts([sil(760, 4000)], w, 5000, opts);
    assert.equal(cut.startMs, 760 + 250);
  });

  test("tiny cuts (< 100 ms) are skipped", () => {
    assert.deepEqual(computeCuts([sil(1000, 1550)], words, 5000, opts), []);
  });

  test("a larger maxPauseMs removes less", () => {
    const a = totalCut(computeCuts([sil(1000, 4000)], words, 5000, { maxPauseMs: 500 }));
    const b = totalCut(computeCuts([sil(1000, 4000)], words, 5000, { maxPauseMs: 1500 }));
    assert.ok(b < a);
  });
});

describe("mapTime and applyCuts", () => {
  const cuts = [sil(1000, 2000), sil(3000, 3500)];

  test("times before a cut are unchanged", () => {
    assert.equal(mapTime(500, cuts), 500);
  });

  test("times after cuts move earlier by everything removed before them", () => {
    assert.equal(mapTime(2500, cuts), 1500);
    assert.equal(mapTime(4000, cuts), 2500);
  });

  test("a time inside a cut maps to where the cut was made", () => {
    assert.equal(mapTime(1500, cuts), 1000);
  });

  test("mapping never goes backwards", () => {
    let prev = -1;
    for (let t = 0; t <= 5000; t += 50) {
      const m = mapTime(t, cuts);
      assert.ok(m >= prev);
      prev = m;
    }
  });

  test("applyCuts shifts every word and keeps each word's length positive", () => {
    const w = applyCuts(heard("a@0 b@2200 c@3600"), cuts);
    assert.deepEqual(w.map((x) => x.startMs), [0, 1200, 2100]);
    assert.ok(w.every((x) => x.endMs > x.startMs));
  });
});

describe("keptSegments", () => {
  test("is the complement of the cuts", () => {
    assert.deepEqual(keptSegments([sil(1000, 2000), sil(3000, 3500)], 5000), [sil(0, 1000), sil(2000, 3000), sil(3500, 5000)]);
  });

  test("handles cuts at the very start and end", () => {
    assert.deepEqual(keptSegments([sil(0, 500), sil(4500, 5000)], 5000), [sil(500, 4500)]);
  });

  test("kept length + cut length = original length", () => {
    const cuts = [sil(100, 900), sil(2000, 2600)];
    const kept = keptSegments(cuts, 4000).reduce((n, s) => n + s.endMs - s.startMs, 0);
    assert.equal(kept + totalCut(cuts), 4000);
  });
});

describe("parseSilences", () => {
  test("reads ffmpeg silencedetect output", () => {
    const stderr = `
[silencedetect @ 0x1] silence_start: 0
[silencedetect @ 0x1] silence_end: 0.525854 | silence_duration: 0.525854
[silencedetect @ 0x1] silence_start: 6.183521
[silencedetect @ 0x1] silence_end: 6.708958 | silence_duration: 0.525437`;
    assert.deepEqual(parseSilences(stderr, 10000), [sil(0, 526), sil(6184, 6709)]);
  });

  test("a silence still open at the end of the file ends at the duration", () => {
    assert.deepEqual(parseSilences("silence_start: 74.19\n", 75912), [sil(74190, 75912)]);
  });

  test("negative starts (ffmpeg can report -0.0x) clamp to 0", () => {
    assert.deepEqual(parseSilences("silence_start: -0.02\nsilence_end: 0.4 | x", 1000), [sil(0, 400)]);
  });
});
