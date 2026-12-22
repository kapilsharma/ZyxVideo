// Splits timed caption words into pages (one caption line each). Pure, unit-tested in
// tests/caption-pages.test.ts (ADR 14).
//
// Rules:
// 1. A page never spans a sentence end (. ! ?) or a pause longer than PAUSE_BREAK_MS.
// 2. A page has at most maxChars characters (a single longer word gets its own page).
// 3. A long sentence is split into as few pages as possible, of balanced length,
//    preferring breaks after commas, semicolons and colons.
// 4. No single-word pages unless unavoidable: a lone word joins its neighbour when it fits.
import type { Word } from "./words";

export type CaptionPage = { words: Word[]; text: string; startMs: number; endMs: number };

export type PageOptions = { maxChars: number };

// A pause this long between words starts a new page.
export const PAUSE_BREAK_MS = 700;
// A page stays up this long after its last word when nothing follows straight away.
export const HOLD_MS = 500;

const SENTENCE_END = /[.!?]["')\]]*$/;
const SOFT_BREAK = /[,;:]["')\]]*$/;

const textOf = (words: Word[]) => words.map((w) => w.text).join(" ");

// Groups of words that must not share a page with their neighbours (rule 1).
const phrases = (words: Word[]): Word[][] => {
  const out: Word[][] = [];
  let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    if (!next || SENTENCE_END.test(w.text) || next.startMs - w.endMs > PAUSE_BREAK_MS) {
      out.push(cur);
      cur = [];
    }
  });
  return out;
};

// Split one phrase into the fewest pages that fit, balanced (rules 2 and 3).
const splitPhrase = (words: Word[], maxChars: number): Word[][] => {
  const n = words.length;
  const len = (i: number, j: number) => textOf(words.slice(i, j)).length;
  if (len(0, n) <= maxChars) return [words];
  for (let k = Math.ceil(len(0, n) / maxChars); k <= n; k++) {
    const target = len(0, n) / k;
    // best[p][j]: min cost to put words[0..j) on p pages; from[p][j]: start of the last page.
    const best = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(Infinity));
    const from = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(-1));
    best[0][0] = 0;
    for (let p = 1; p <= k; p++) {
      for (let j = 1; j <= n; j++) {
        for (let i = p - 1; i < j; i++) {
          if (best[p - 1][i] === Infinity) continue;
          const l = len(i, j);
          if (l > maxChars && j - i > 1) continue;
          let cost = (l - target) ** 2;
          if (j - i === 1 && n > 1) cost += 1e5; // lone word
          // Prefer breaking after a comma, unless the lines become very uneven.
          if (j < n && SOFT_BREAK.test(words[j - 1].text)) cost -= 0.15 * target ** 2;
          if (best[p - 1][i] + cost < best[p][j]) {
            best[p][j] = best[p - 1][i] + cost;
            from[p][j] = i;
          }
        }
      }
    }
    if (best[k][n] === Infinity) continue;
    const pages: Word[][] = [];
    for (let p = k, j = n; p > 0; p--) {
      const i = from[p][j];
      pages.unshift(words.slice(i, j));
      j = i;
    }
    return pages;
  }
  return words.map((w) => [w]);
};

// A lone word joins the page before (same sentence) or after, if the result fits (rule 4).
const mergeLoneWords = (pages: Word[][], maxChars: number): Word[][] => {
  const out = pages.map((p) => [...p]);
  for (let i = 0; i < out.length; i++) {
    if (out[i].length !== 1 || out.length === 1) continue;
    const prev = out[i - 1];
    const next = out[i + 1];
    const fits = (a: Word[], b: Word[]) => textOf([...a, ...b]).length <= maxChars;
    if (prev && !SENTENCE_END.test(prev[prev.length - 1].text) && fits(prev, out[i])) {
      prev.push(...out[i]);
      out.splice(i--, 1);
    } else if (next && !SENTENCE_END.test(out[i][0].text) && fits(out[i], next)) {
      next.unshift(...out[i]);
      out.splice(i--, 1);
    }
  }
  return out;
};

export const paginate = (words: Word[], opts: PageOptions): CaptionPage[] => {
  const groups = mergeLoneWords(
    phrases(words).flatMap((p) => splitPhrase(p, opts.maxChars)),
    opts.maxChars,
  );
  return groups.map((g, i) => {
    const startMs = g[0].startMs;
    const lastEnd = g[g.length - 1].endMs + HOLD_MS;
    const nextStart = groups[i + 1]?.[0].startMs ?? Infinity;
    return { words: g, text: textOf(g), startMs, endMs: Math.min(lastEnd, nextStart) };
  });
};
