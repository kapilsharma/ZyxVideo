// Whisper output -> words.json (ADR 8 decision 1).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { cleanWords, type RawCaption } from "../scripts/clean-words";

// Shape of @remotion/install-whisper-cpp toCaptions() output: leading space = new word,
// timestampMs = DTW time (or null when DTW is off).
const cap = (text: string, startMs: number, endMs: number, timestampMs: number | null = null): RawCaption => ({
  text,
  startMs,
  endMs,
  timestampMs,
});

describe("cleanWords: DTW timing", () => {
  test("uses DTW time minus 80 ms as the word start", () => {
    const { words, usedDtw } = cleanWords([cap("A", 0, 420, 460), cap(" message", 420, 680, 740)]);
    assert.equal(usedDtw, true);
    assert.deepEqual(words.map((w) => w.startMs), [380, 660]);
  });

  test("ignores Whisper's segment offsets when DTW is present", () => {
    // Offsets stretched "other" over a pause (4510-5470); DTW says 3760.
    const { words } = cleanWords([cap("each", 4170, 4510, 3460), cap(" other", 4510, 5470, 3760), cap(" There", 5600, 6020, 5560)]);
    assert.equal(words[1].startMs, 3680);
    assert.ok(words[1].endMs < 4300, `other ends at ${words[1].endMs}`);
  });

  test("end = next start, capped by 150 + 70 ms per character", () => {
    const { words } = cleanWords([cap("Hi", 0, 0, 100), cap(" there.", 0, 0, 5000)]);
    assert.equal(words[0].endMs, 20 + 150 + 70 * 2);
  });

  test("falls back to offsets when DTW is missing (flash attention on)", () => {
    const { words, usedDtw } = cleanWords([cap("A", 0, 420), cap(" queue", 420, 680)]);
    assert.equal(usedDtw, false);
    assert.deepEqual(words.map((w) => [w.startMs, w.endMs]), [[0, 420], [420, 680]]);
  });

  test("starts strictly increase when DTW times tie", () => {
    const { words } = cleanWords([cap("for", 0, 0, 3300), cap(" each", 0, 0, 3300), cap(" other", 0, 0, 3300)]);
    assert.ok(words[1].startMs > words[0].startMs && words[2].startMs > words[1].startMs);
    for (const w of words) assert.ok(w.endMs > w.startMs);
  });
});

describe("cleanWords: tokens into words", () => {
  test("merges sub-word tokens (no leading space) into one word", () => {
    const { words } = cleanWords([cap(" It", 0, 0, 880), cap(" dec", 0, 0, 890), cap("ou", 0, 0, 908), cap("ples", 0, 0, 926)]);
    assert.deepEqual(words.map((w) => w.text), ["It", "decouples"]);
    assert.equal(words[1].startMs, 890 - 80);
  });

  test("merges punctuation tokens into the previous word", () => {
    const { words } = cleanWords([cap("queue", 0, 0, 100), cap(".", 0, 0, 200), cap(" It", 0, 0, 300), cap(",", 0, 0, 350)]);
    assert.deepEqual(words.map((w) => w.text), ["queue.", "It,"]);
  });

  test("drops markers like [BLANK_AUDIO] and (music)", () => {
    const { words } = cleanWords([cap("[BLANK_AUDIO]", 0, 0, 0), cap(" Hello", 0, 0, 500), cap(" (music)", 0, 0, 900)]);
    assert.deepEqual(words.map((w) => w.text), ["Hello"]);
  });

  test("strips quote marks Whisper wraps around sentences", () => {
    const { words } = cleanWords([cap('"What', 0, 0, 100), cap(" is", 0, 0, 300), cap(' it?"', 0, 0, 500)]);
    assert.deepEqual(words.map((w) => w.text), ["What", "is", "it?"]);
  });

  test("returns no words for silence", () => {
    assert.deepEqual(cleanWords([]).words, []);
    assert.deepEqual(cleanWords([cap("[BLANK_AUDIO]", 0, 1000, 0)]).words, []);
  });
});
