// Test helpers: build scenes and Whisper words from compact strings.
import type { Scene, ScenesFile } from "../src/schema";
import type { Word } from "../src/words";

// heard("A@0 message@300 queue.@600") -> words starting at those ms. Each word ends at the
// next word's start, capped at 150 + 70 ms per character, like cleanWords() output.
export const heard = (spec: string): Word[] => {
  const parts = spec.trim().split(/\s+/).map((p) => {
    const at = p.lastIndexOf("@");
    return { text: p.slice(0, at), startMs: Number(p.slice(at + 1)) };
  });
  return parts.map((p, i) => ({
    ...p,
    endMs: Math.min(parts[i + 1]?.startMs ?? Infinity, p.startMs + 150 + 70 * p.text.length),
  }));
};

// Speak `text` from `startMs`, one word every `stepMs`.
export const speak = (text: string, startMs: number, stepMs = 300): Word[] =>
  text.split(/\s+/).map((t, i) => ({
    text: t,
    startMs: startMs + i * stepMs,
    endMs: startMs + (i + 1) * stepMs,
  }));

export const titleScene = (id: string, narration: string): Scene => ({ id, type: "title", text: id, narration });

export const project = (...scenes: Scene[]): ScenesFile => ({
  title: "test",
  fps: 30,
  voice: "voice.mp3",
  format: "landscape",
  captions: { enabled: true, position: "bottom", fontSize: 52, maxChars: 42 },
  transition: { type: "none", durationMs: 400 },
  scenes,
});

export const frame = (ms: number) => Math.round((ms / 1000) * 30);
