// Scene timing from narration alignment (ADR 8).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { buildTimeline, MAX_PADDING_MS, TimingError } from "../src/timing";
import { frame, heard, project, speak, titleScene } from "./helpers";

describe("buildTimeline: scene boundaries", () => {
  const spec = project(
    titleScene("s1", "A message queue lets services talk."),
    titleScene("s2", "There are three main reasons."),
  );
  // s1 spoken 500-2000 ms, pause, s2 spoken 2600-4100 ms.
  const words = [...speak("A message queue lets services talk.", 500), ...speak("There are three main reasons.", 2600)];
  const t = buildTimeline(spec, words);

  test("first scene starts at frame 0", () => {
    assert.equal(t.scenes[0].from, 0);
  });

  test("next scene starts 150 ms before its first word", () => {
    assert.equal(t.scenes[1].from, frame(2600 - 150));
  });

  test("scenes are contiguous: each ends where the next starts", () => {
    assert.equal(t.scenes[0].from + t.scenes[0].durationInFrames, t.scenes[1].from);
  });

  test("video ends 600 ms after the last word", () => {
    const lastEnd = words[words.length - 1].endMs;
    assert.equal(t.durationInFrames, frame(lastEnd + 600));
    assert.equal(t.scenes[1].from + t.scenes[1].durationInFrames, t.durationInFrames);
  });

  test("narration span is first word start to last word end", () => {
    assert.deepEqual(t.scenes[1].narrationMs, { start: 2600, end: 2600 + 5 * 300 });
  });

  test("exact speech matches 100% and gives no warnings", () => {
    assert.deepEqual(t.scenes.map((s) => s.matchRatio), [1, 1]);
    assert.deepEqual(t.warnings, []);
  });

  test("ids come from the scene file", () => {
    assert.deepEqual(t.scenes.map((s) => s.id), ["s1", "s2"]);
  });
});

describe("buildTimeline: tolerates real transcription differences", () => {
  test('digits match spelled-out numbers ("2" = "two")', () => {
    const spec = project(titleScene("s1", "Two services talk."));
    const t = buildTimeline(spec, heard("2@0 services@300 talk.@600"));
    assert.equal(t.scenes[0].matchRatio, 1);
  });

  test("near-identical words still match (queue / queues)", () => {
    const spec = project(titleScene("s1", "Queues decouple services."));
    const t = buildTimeline(spec, heard("Queue@0 decouple@300 services.@600"));
    assert.equal(t.scenes[0].matchRatio, 1);
  });

  test("punctuation and case are ignored", () => {
    const spec = project(titleScene("s1", "Trade-offs, really?"));
    const t = buildTimeline(spec, heard("trade@0 offs@200 REALLY@500"));
    assert.equal(t.scenes[0].matchRatio, 1);
  });

  test("a few misheard words still pass, with a lower match ratio", () => {
    // Real case from the first recording: base.en heard "Cues have great offs."
    const spec = project(
      titleScene("s1", "The consumer acknowledges it."),
      titleScene("s2", "Queues have trade-offs. Expect duplicate deliveries."),
    );
    const words = heard(
      "The@0 consumer@300 acknowledges@600 it.@1200 Cues@2000 have@2300 great@2500 offs.@2800 Expect@3500 duplicate@3800 delivery.@4300",
    );
    const t = buildTimeline(spec, words);
    assert.ok(t.scenes[1].matchRatio >= 0.5 && t.scenes[1].matchRatio < 1, `ratio ${t.scenes[1].matchRatio}`);
  });

  test("extra heard words (fillers, repeats) do not break matching", () => {
    const spec = project(titleScene("s1", "Producing a message is one call."));
    const t = buildTimeline(spec, heard("Um@0 producing@400 a@700 message@900 is@1300 is@1500 one@1700 call.@2000"));
    assert.equal(t.scenes[0].matchRatio, 1);
  });

  test("a misheard last word still counts toward its scene's speech", () => {
    // "work" heard as "for." used to be dropped, shortening the scene's narration span.
    const spec = project(titleScene("s1", "It retries failed work."), titleScene("s2", "Here is a spike."));
    const words = heard("It@0 retries@300 fail@700 for.@1000 Here@2000 is@2300 a@2500 spike.@2700");
    const t = buildTimeline(spec, words);
    assert.equal(t.scenes[0].narrationMs.end, words[3].endMs);
  });
});

describe("buildTimeline: failures name the scene", () => {
  test("narration not in the recording throws a TimingError naming the scene", () => {
    const spec = project(
      titleScene("intro", "A message queue lets services talk."),
      titleScene("kafka", "Kafka partitions give ordering per key across brokers."),
    );
    const words = speak("A message queue lets services talk. There are three main reasons.", 0);
    assert.throws(
      () => buildTimeline(spec, words),
      (e: unknown) => e instanceof TimingError && /scene "kafka" \(#2\)/.test(e.message) && !/"intro"/.test(e.message),
    );
  });

  const ten = "alpha bravo charlie delta echo foxtrot golf hotel india juliet";
  const heardWith = (correct: number) =>
    speak(ten.split(" ").map((w, i) => (i < correct ? w : `zz${i}`)).join(" "), 0);

  test("a scene with under 50% of its words heard fails (3 of 10)", () => {
    assert.throws(() => buildTimeline(project(titleScene("s1", ten)), heardWith(3)), TimingError);
  });

  test("a scene with over 50% of its words heard passes (6 of 10)", () => {
    const t = buildTimeline(project(titleScene("s1", ten)), heardWith(6));
    assert.equal(t.scenes[0].matchRatio, 0.6);
  });

  test("an empty recording throws", () => {
    assert.throws(() => buildTimeline(project(titleScene("s1", "Hello there.")), []), TimingError);
  });

  test("scenes recorded in a different order than scenes.json fail", () => {
    const spec = project(
      titleScene("s1", "Producers send events to the broker."),
      titleScene("s2", "Consumers acknowledge every message later."),
    );
    const words = speak("Consumers acknowledge every message later. Producers send events to the broker.", 0);
    assert.throws(() => buildTimeline(spec, words), TimingError);
  });
});

describe("buildTimeline: padding warning (acceptance check)", () => {
  const spec = project(titleScene("s1", "Short line."), titleScene("s2", "Next line."));

  test("a pause over 1 s after a scene's narration gives a warning naming the scene", () => {
    const words = heard("Short@0 line.@300 Next@3000 line.@3300");
    const t = buildTimeline(spec, words);
    assert.equal(t.warnings.length, 1);
    assert.match(t.warnings[0], /scene "s1"/);
  });

  test("a short pause gives no warning", () => {
    const words = heard("Short@0 line.@300 Next@900 line.@1200");
    const t = buildTimeline(spec, words);
    assert.deepEqual(t.warnings, []);
    for (const s of t.scenes) {
      const len = (s.durationInFrames / 30) * 1000;
      assert.ok(len - (s.narrationMs.end - s.narrationMs.start) <= MAX_PADDING_MS);
    }
  });
});

describe("buildTimeline: scene words for cues", () => {
  test("each scene gets its own script words, in frames relative to the scene", () => {
    const spec = project(titleScene("s1", "One two."), titleScene("s2", "Three four."));
    const t = buildTimeline(spec, heard("one@0 two@300 three@1000 four@1300"));
    assert.deepEqual(t.scenes[1].words.map((w) => w.text), ["Three", "four."]);
    assert.equal(t.scenes[1].words[0].fromFrame, frame(1000) - t.scenes[1].from);
    assert.ok(t.scenes[1].words.every((w) => w.fromFrame >= 0));
  });
});
