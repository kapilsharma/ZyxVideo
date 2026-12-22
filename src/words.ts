// Shape of projects/<name>/words.json, written by scripts/transcribe.ts.
// Generated file: never edit by hand, re-run `npm run captions -- <name>`.

export type Word = {
  text: string; // as spoken, without leading space; trailing punctuation kept for captions
  startMs: number;
  endMs: number;
};

export type WordsFile = {
  version: 1;
  voice: string; // file name it was made from
  voiceSha1: string; // to detect a re-recorded voice
  model: string;
  words: Word[];
};
