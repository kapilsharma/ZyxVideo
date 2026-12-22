// Caption words: script text timed by the recording (ADR 10).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { buildTimeline } from "../src/timing";
import { heard, project, titleScene } from "./helpers";

const captionsFor = (narrations: string[], heardSpec: string) =>
  buildTimeline(project(...narrations.map((n, i) => titleScene(`s${i + 1}`, n))), heard(heardSpec)).captions;

describe("captions use the script text", () => {
  test("captions are the narration words exactly as written", () => {
    const c = captionsFor(["Queues have trade-offs.", "Expect duplicate deliveries."], "Cues@0 have@300 great@500 offs.@800 Expect@1500 duplicate@1800 delivery.@2300");
    assert.deepEqual(c.map((w) => w.text), ["Queues", "have", "trade-offs.", "Expect", "duplicate", "deliveries."]);
  });

  test("one caption word per script word, across all scenes", () => {
    const c = captionsFor(["One two three.", "Four five."], "one@0 two@300 three@600 four@1200 five@1500");
    assert.equal(c.length, 5);
  });
});

describe("caption timing", () => {
  test("matched words take the heard word's start", () => {
    const c = captionsFor(["A message queue."], "A@100 message@400 queue.@900");
    assert.deepEqual(c.map((w) => w.startMs), [100, 400, 900]);
  });

  test("a misheard word takes the time of what was heard in its place", () => {
    // "Queues" was heard as "Cues" at 2000 ms.
    const c = captionsFor(["It ends.", "Queues have limits."], "It@0 ends.@300 Cues@2000 have@2300 limits.@2600");
    assert.equal(c.find((w) => w.text === "Queues")!.startMs, 2000);
  });

  test("a script word with nothing heard in its gap is placed between its neighbours", () => {
    const c = captionsFor(["Send the message now."], "Send@0 message@1000 now.@1300");
    const the = c.find((w) => w.text === "the")!;
    assert.ok(the.startMs > 0 && the.startMs < 1000, `the at ${the.startMs}`);
  });

  test("...even when the previous word runs right up to the next one", () => {
    // "Send" ends exactly where "message" starts; "the" must still land before "message".
    const c = captionsFor(["Send the message now."], "Send@0 message@300 now.@700");
    const [send, the, message] = c;
    assert.ok(send.startMs < the.startMs && the.startMs < message.startMs, `${send.startMs} ${the.startMs} ${message.startMs}`);
    assert.equal(message.startMs, 300);
  });

  test('several script words on one heard word share its time ("200" -> "two hundred")', () => {
    const c = captionsFor(["From two hundred to ten."], "From@0 200@300 to@900 ten.@1200");
    const two = c.find((w) => w.text === "two")!;
    const hundred = c.find((w) => w.text === "hundred")!;
    assert.equal(two.startMs, 300);
    assert.ok(hundred.startMs > two.startMs + 100 && hundred.startMs < 900, `hundred at ${hundred.startMs}`);
  });

  test("starts strictly increase and every word ends after it starts", () => {
    const c = captionsFor(
      ["Requests jump from two hundred to twelve hundred per second.", "Without a queue the database would fall over."],
      "Request@0 jumps@300 from@700 200@1300 to@1600 12,000@1900 per@2500 second.@2800 Without@3900 a@4100 queue,@4300 the@4800 database@5000 would@5500 fail@5700 over.@6000",
    );
    for (let i = 0; i < c.length; i++) {
      assert.ok(c[i].endMs > c[i].startMs, `${c[i].text} ends after it starts`);
      if (i > 0) assert.ok(c[i].startMs > c[i - 1].startMs, `${c[i].text} after ${c[i - 1].text}`);
    }
  });

  test("a word never runs into the next word, and is capped before a long pause", () => {
    const c = captionsFor(["Short. Long pause."], "Short.@0 Long@5000 pause.@5300");
    assert.ok(c[0].endMs <= 150 + 70 * "Short.".length);
    assert.ok(c[1].endMs <= c[2].startMs);
  });
});
