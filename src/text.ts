// Text normalisation shared by narration matching and bullet cues.

const NUMBER_WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen",
  "nineteen", "twenty",
];

// Lowercase, strip punctuation, spell out small numbers ("2" -> "two").
export const normalizeToken = (raw: string): string => {
  const t = raw
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/'s$/, "s")
    .replace(/[^a-z0-9]/g, "");
  if (/^\d+$/.test(t) && Number(t) <= 20) return NUMBER_WORDS[Number(t)];
  return t;
};

// Split text into normalised tokens. Hyphens, slashes and arrows separate words.
export const tokenize = (text: string): string[] =>
  text
    .split(/[\s\-–—/→]+/)
    .map(normalizeToken)
    .filter((t) => t.length > 0);

const levenshtein = (a: string, b: string): number => {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
};

// 1 = identical, 0 = nothing in common.
export const similarity = (a: string, b: string): number => {
  if (a === b) return 1;
  const longest = Math.max(a.length, b.length);
  return longest === 0 ? 1 : 1 - levenshtein(a, b) / longest;
};

// Loose match for bullet cues: same word, or one is a stem of the other ("decouple"/"decouples").
export const wordsMatch = (a: string, b: string): boolean =>
  a === b ||
  (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a))) ||
  similarity(a, b) >= 0.8;
