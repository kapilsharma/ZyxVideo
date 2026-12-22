// Pre-commit privacy rules (ADR 24).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { checkStaged, isBinary, MAX_BYTES, parseWords, type StagedFile } from "../scripts/commit-guard";

const text = (path: string, body = "hello"): StagedFile => ({ path, size: body.length, text: body });
const reasons = (files: StagedFile[], words: string[] = []) => checkStaged(files, words).map((p) => `${p.path}: ${p.reason}`);

describe("blocked locations and files", () => {
  for (const p of ["projects/kafka/scenes.json", "localdocs/TUTORIAL.md", "claude/features.md", "handover/HANDOVER.md", "out/demo.mp4.props.json", "src/generated/preview-props.json"]) {
    test(`${p} is blocked`, () => {
      assert.ok(reasons([text(p)]).some((r) => r.includes("never go into this public repo")), JSON.stringify(reasons([text(p)])));
    });
  }

  test("the folder check is case-insensitive (Windows paths)", () => {
    assert.equal(checkStaged([text("Projects/Demo/voice.txt")], []).length, 1);
  });

  test(".env and .private-words anywhere are blocked", () => {
    assert.equal(checkStaged([text("config/.env"), text(".private-words")], []).length, 2);
  });

  test("ordinary source, docs and tests pass", () => {
    assert.deepEqual(reasons([text("src/timing.ts"), text("docs/adr/0001.md"), text("examples/demo/scenes.json"), text("tests/visual/assets/box.svg")]), []);
  });

  test("a folder name that only starts the same is fine", () => {
    assert.deepEqual(reasons([text("projects-notes.md"), text("src/outline.ts")]), []);
  });
});

describe("media and size", () => {
  for (const ext of [".mp3", ".m4a", ".wav", ".mp4", ".MOV"]) {
    test(`${ext} files are blocked anywhere`, () => {
      assert.ok(reasons([{ path: `examples/demo/voice${ext}`, size: 10, text: null }]).some((r) => r.includes("recordings, renders")));
    });
  }

  test("images are allowed", () => {
    assert.deepEqual(reasons([{ path: "tests/visual/reference/title.png", size: 30000, text: null }]), []);
  });

  test("files over 1 MB are blocked, at 1 MB they pass", () => {
    assert.ok(reasons([{ path: "big.bin", size: MAX_BYTES + 1, text: null }]).some((r) => r.includes("over the 1 MB limit")));
    assert.deepEqual(reasons([{ path: "ok.bin", size: MAX_BYTES, text: null }]), []);
  });
});

describe("personal words", () => {
  test("a listed word in a text file is blocked, case-insensitive, with its line", () => {
    const r = reasons([text("README.md", "line one\nCall me on 98765 43210\n")], ["98765 43210"]);
    assert.deepEqual(r, ["README.md: contains a word from .private-words (line 2)"]);
    assert.equal(checkStaged([text("a.md", "MY.NAME@EXAMPLE.COM")], ["my.name@example.com"]).length, 1);
  });

  test("binary files are not text-scanned", () => {
    assert.deepEqual(reasons([{ path: "a.png", size: 5, text: null }], ["secret"]), []);
  });

  test("no words, no word problems", () => {
    assert.deepEqual(reasons([text("a.md", "anything at all")], []), []);
  });

  test("parseWords: one per line, comments and short lines ignored", () => {
    assert.deepEqual(parseWords("# comment\nme@example.com\n\n  ab  \nhome street # note\r\nxyz"), ["me@example.com", "home street", "xyz"]);
  });
});

describe("isBinary", () => {
  test("NUL byte means binary", () => {
    assert.equal(isBinary(Buffer.from([0x89, 0x50, 0x00, 0x47])), true);
    assert.equal(isBinary(Buffer.from("plain text ✓", "utf8")), false);
  });
});
