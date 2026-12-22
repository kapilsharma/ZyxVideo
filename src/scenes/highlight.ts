// A small regex highlighter for short code snippets on slides. Not a full parser: enough for
// keywords, strings, comments, numbers, function calls and types. No dependency (ADR 9).
import type { CodeLanguage } from "../schema";

export type TokenKind = "plain" | "keyword" | "string" | "comment" | "number" | "function" | "type" | "punct";
export type Token = { kind: TokenKind; text: string };

const words = (s: string) => new Set(s.split(/\s+/).filter(Boolean));

const JS = words(`
  await async break case catch class const continue default delete do else enum export extends
  false finally for from function if implements import in instanceof interface let new null of
  private protected public readonly return static super switch this throw true try type typeof
  undefined var void while yield as satisfies`);

const KEYWORDS: Record<CodeLanguage, Set<string>> = {
  ts: JS, tsx: JS, js: JS, jsx: JS,
  python: words(`and as assert async await break class continue def del elif else except False
    finally for from global if import in is lambda None nonlocal not or pass raise return True try
    while with yield self`),
  php: words(`abstract and array as break case catch class clone const continue declare default do
    echo else elseif empty extends final finally fn for foreach function global if implements
    include interface instanceof isset list match namespace new null private protected public
    readonly require return static switch throw trait true false try use var while yield`),
  java: words(`abstract boolean break byte case catch char class continue default do double else
    enum extends final finally float for if implements import instanceof int interface long new
    null package private protected public return short static super switch this throw throws true
    false try void volatile while var record`),
  go: words(`break case chan const continue default defer else fallthrough for func go goto if
    import interface map package range return select struct switch type var nil true false err`),
  sql: words(`select from where insert into values update set delete create table index on join
    left right inner outer group by order having limit offset as and or not null primary key
    foreign references begin commit rollback transaction distinct count sum avg min max`),
  json: words(`true false null`),
  bash: words(`if then else elif fi for while do done case esac function in export local return
    echo cd sudo`),
  text: new Set(),
};

const HASH_COMMENT = new Set<CodeLanguage>(["python", "bash", "php"]);
const CASE_INSENSITIVE = new Set<CodeLanguage>(["sql"]);

// Tokenises one line. Block comments are only recognised within a line (fine for slides).
export const highlightLine = (line: string, lang: CodeLanguage): Token[] => {
  if (lang === "text") return [{ kind: "plain", text: line }];
  const kw = KEYWORDS[lang];
  const out: Token[] = [];
  const push = (kind: TokenKind, text: string) => {
    const last = out[out.length - 1];
    if (last && last.kind === kind) last.text += text;
    else out.push({ kind, text });
  };
  let i = 0;
  while (i < line.length) {
    const rest = line.slice(i);
    let m: RegExpMatchArray | null;
    if (
      (m = rest.match(/^\/\/.*/)) ||
      (m = rest.match(/^\/\*.*?(\*\/|$)/)) ||
      (HASH_COMMENT.has(lang) && (m = rest.match(/^#.*/))) ||
      (lang === "sql" && (m = rest.match(/^--.*/)))
    ) {
      push("comment", m[0]);
    } else if ((m = rest.match(/^(["'`])(?:\\.|(?!\1).)*\1?/))) {
      push("string", m[0]);
    } else if ((m = rest.match(/^\d[\d_]*(\.\d+)?/))) {
      push("number", m[0]);
    } else if ((m = rest.match(/^[A-Za-z_$][\w$]*/))) {
      const word = m[0];
      const isKw = kw.has(CASE_INSENSITIVE.has(lang) ? word.toLowerCase() : word);
      const after = line.slice(i + word.length);
      if (isKw) push("keyword", word);
      else if (/^\s*\(/.test(after)) push("function", word);
      else if (/^[A-Z]/.test(word) && lang !== "sql") push("type", word);
      else push("plain", word);
    } else if ((m = rest.match(/^[{}()[\];,.:=<>+\-*/!&|?%^~@]+/))) {
      push("punct", m[0]);
    } else {
      push("plain", rest[0]);
      m = [rest[0]] as RegExpMatchArray;
    }
    i += m[0].length;
  }
  return out;
};

// Colours tuned for the dark theme (src/theme.ts).
export const tokenColors: Record<TokenKind, string> = {
  plain: "#e2e8f0",
  keyword: "#c084fc",
  string: "#86efac",
  comment: "#64748b",
  number: "#fdba74",
  function: "#7dd3fc",
  type: "#fde68a",
  punct: "#94a3b8",
};
