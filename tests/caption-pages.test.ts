// Caption line splitting (ADR 14).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { HOLD_MS, paginate } from "../src/caption-pages";
import { speak } from "./helpers";

const lines = (text: string, maxChars = 42, stepMs = 300) => paginate(speak(text, 0, stepMs), { maxChars }).map((p) => p.text);

describe("paginate: line breaks", () => {
  test("a short sentence is one line", () => {
    assert.deepEqual(lines("What is a message queue?"), ["What is a message queue?"]);
  });

  test("a new line starts after every sentence end", () => {
    assert.deepEqual(lines("Queues have trade-offs. Expect duplicates."), ["Queues have trade-offs.", "Expect duplicates."]);
  });

  test("a long pause starts a new line, even mid-sentence", () => {
    const words = [...speak("Send the order", 0), ...speak("and return.", 3000)];
    assert.deepEqual(paginate(words, { maxChars: 42 }).map((p) => p.text), ["Send the order", "and return."]);
  });

  test("no line is longer than maxChars", () => {
    const text =
      "The consumer handles each message and then acknowledges it. If it crashes before the acknowledgement, the queue delivers the message again.";
    for (const max of [24, 32, 42]) {
      for (const l of lines(text, max)) assert.ok(l.length <= max, `"${l}" > ${max}`);
    }
  });

  test("a single word longer than maxChars gets its own line", () => {
    assert.deepEqual(lines("Supercalifragilistic word.", 10), ["Supercalifragilistic", "word."]);
  });

  test("every word appears once, in order", () => {
    const text = "Teams add a queue for three reasons. It decouples services, it absorbs traffic spikes, and it retries failed work.";
    assert.equal(lines(text).join(" "), text);
  });
});

describe("paginate: balance and readability", () => {
  test("a long sentence is split into balanced lines, not a full line plus a scrap", () => {
    // 76 chars -> 2 lines; greedy filling would give a 41-char line and a 34-char line at best,
    // or leave "work." alone. Balanced lines differ by at most ~15 chars.
    const l = lines("It decouples services, it absorbs traffic spikes, and it retries failed work.");
    assert.equal(l.length, 2);
    assert.ok(Math.abs(l[0].length - l[1].length) <= 15, JSON.stringify(l));
  });

  test("balances a sentence without commas", () => {
    assert.deepEqual(lines("A producer sends messages to the queue and moves on."), [
      "A producer sends messages",
      "to the queue and moves on.",
    ]);
  });

  test("never splits a long sentence so that one word is left alone (narrow lines)", () => {
    const l = lines("Monitor queue depth so you notice when consumers fall behind.", 16);
    assert.ok(l.every((x) => x.includes(" ")), JSON.stringify(l));
    assert.ok(l.every((x) => x.length <= 16), JSON.stringify(l));
  });

  test("prefers to break after a comma over a slightly more even split", () => {
    assert.deepEqual(lines("Queues buffer load, so services can scale on their own."), [
      "Queues buffer load,",
      "so services can scale on their own.",
    ]);
  });

  test("does not break at a comma that would make the lines very uneven", () => {
    const l = lines("Yes, a message queue lets two services talk without waiting.");
    assert.notEqual(l[0], "Yes,");
  });

  test("never leaves a single word alone on a line when it can join a neighbour", () => {
    // The real case: "work." used to sit alone after a short pause.
    const words = [...speak("and it retries failed", 0), ...speak("work.", 2000)];
    const l = paginate(words, { maxChars: 42 }).map((p) => p.text);
    assert.deepEqual(l, ["and it retries failed work."]);
  });

  test("a lone word does not join a line from the previous sentence", () => {
    const words = [...speak("Done.", 0), ...speak("Next", 3000), ...speak("part of it.", 6000)];
    const l = paginate(words, { maxChars: 42 }).map((p) => p.text);
    assert.ok(!l.includes("Done. Next"), JSON.stringify(l));
  });

  test("a one-word sentence may stand alone", () => {
    assert.deepEqual(lines("Done. Next part."), ["Done.", "Next part."]);
  });
});

describe("paginate: timing", () => {
  test("a line starts with its first word", () => {
    const pages = paginate(speak("One two. Three four.", 1000), { maxChars: 42 });
    assert.deepEqual(pages.map((p) => p.startMs), [1000, 1600]);
  });

  test("a line ends when the next one starts, or HOLD_MS after its last word", () => {
    const words = [...speak("First line.", 0), ...speak("Second line.", 5000)];
    const [a, b] = paginate(words, { maxChars: 42 });
    assert.equal(a.endMs, words[1].endMs + HOLD_MS);
    assert.equal(b.endMs, words[3].endMs + HOLD_MS);
    const close = paginate([...speak("First line.", 0), ...speak("Second line.", 700)], { maxChars: 42 });
    assert.equal(close[0].endMs, close[1].startMs);
  });

  test("lines never overlap", () => {
    const pages = paginate(speak("A b c. D e f g h i j k l m n o p q r s t u v w x y z. End.", 0, 150), { maxChars: 12 });
    for (let i = 1; i < pages.length; i++) assert.ok(pages[i].startMs >= pages[i - 1].endMs);
  });

  test("no words, no lines", () => {
    assert.deepEqual(paginate([], { maxChars: 42 }), []);
  });
});
