// The design check's rules, as plain functions with no file access, so the command line script
// (scripts/check-design.mjs) and the test (test/design-check.test.js, which runs inside the Workers runtime) share them.
//
// What it catches: a hand-typed size or colour inside a Tailwind class (p-[13px], text-[17px], w-[350px],
// gap-[1.1rem], rounded-[10px], bg-[#123456], text-[rgb(...)]) and a hex or rgb colour in an inline style.
// Sizes and colours belong in app/app.css, as theme settings, and are used by name (p-4, text-lamp).
//
// What it lets through without a note:
//   - grid templates (grid-cols-[...], grid-rows-[...]),
//   - the container query variant @min-[34rem] (TimeGrid),
//   - counters and content-['...'],
//   - values that read a theme setting: var(--x), and calc() that contains var(--x),
//   - env(...) on its own (the phone's safe areas) and colours built from a setting with color-mix or "from".
// Anything else that is deliberate goes in scripts/design-allowlist.json, with a reason.

const LENGTH = /(?<![A-Za-z0-9.])-?(?:\d+\.?\d*|\.\d+)(?:px|rem|em|vh|vw|svh|svw|lvh|lvw|dvh|dvw|vmin|vmax|ch|ex|pt|pc|cm|mm|in|cqw|cqh)(?![A-Za-z])/;
const BARE_PERCENT = /^-?(?:\d+\.?\d*|\.\d+)%$/;
const HEX = /#[0-9a-fA-F]{3,8}(?![0-9a-zA-Z])/;
const COLOUR_FN = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/;

// Utilities whose bracket value is not a size or colour.
const FREE_UTILITIES = /^(?:grid-cols|grid-rows|content|counter-reset|counter-increment|animate)$/;
// Variants allowed with a hand-typed length.
const FREE_VARIANTS = new Set(["@min-[34rem]"]);

/** Split on a character, ignoring any inside [], () or {}. */
function splitTop(text, ch) {
  const out = [];
  let depth = 0, from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if ("[({".includes(c)) depth++;
    else if ("])}".includes(c)) depth--;
    else if (c === ch && depth === 0) { out.push(text.slice(from, i)); from = i + 1; }
  }
  out.push(text.slice(from));
  return out;
}

/** Why a bracket value is hand-typed, or "" if it is fine. */
export function valueProblem(raw) {
  let v = raw.replace(/^(?:length|color|percentage|number|url|family-name|position|image|absolute-size|relative-size|angle|ratio):/, "");
  if (/^var\(/.test(v) || /^--/.test(v)) return "";
  if (/^calc\(/.test(v) && v.includes("var(--")) return "";
  // env(safe-area-inset-top,0px) and friends: the phone's own measurements.
  for (let prev; prev !== v; ) { prev = v; v = v.replace(/env\([^()]*\)/g, "env"); }
  if (BARE_PERCENT.test(v)) return `a hand-typed size (${raw})`;
  if (LENGTH.test(v)) return `a hand-typed size (${raw})`;
  const noRelative = v.replace(/\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\(from_[^)]*\)/g, "");
  if (HEX.test(noRelative) || COLOUR_FN.test(noRelative)) return `a hand-typed colour (${raw})`;
  return "";
}

/** The problems with one class token, as short reasons. */
export function tokenProblems(token) {
  if (!token.includes("[")) return [];
  const problems = [];
  const parts = splitTop(token, ":");
  const utility = parts.pop().replace(/^!|!$/g, "").replace(/^-/, "");
  // Variants: min-[800px]:, max-[420px]:, @min-[34rem]:. Others, like aria-[current=true] or [&:focus-within], hold no sizes.
  for (const variant of parts) {
    if (FREE_VARIANTS.has(variant)) continue;
    const m = variant.match(/^(?:@?(?:min|max)-)\[(.+)\]$/);
    if (m) { const p = valueProblem(m[1]); if (p) problems.push(`variant ${variant}: ${p}`); }
  }
  // An arbitrary property: [mask-image:...] or [transform:...]
  const prop = utility.match(/^\[([a-z-]+):(.+)\]$/);
  if (prop) {
    if (!FREE_UTILITIES.test(prop[1])) { const p = valueProblem(prop[2]); if (p) problems.push(p); }
    return problems;
  }
  // A value: p-[13px], bg-[#123456], text-[length:1.2rem], opacity-[.5]
  const val = utility.match(/^([a-z@][a-z0-9-]*?)-\[(.+)\](?:\/.+)?$/);
  if (val) {
    if (FREE_UTILITIES.test(val[1])) return problems;
    const p = valueProblem(val[2]);
    if (p) problems.push(p);
  }
  return problems;
}

/**
 * Read a TypeScript or TSX file's text: returns the string contents with their line numbers, and the code with
 * comments and strings blanked out (so a style prop can be searched without matching a comment).
 */
export function scan(source) {
  const strings = [];
  const n = source.length;
  const code = source.split("");
  const line = (i) => source.slice(0, i).split("\n").length;
  const stack = []; // template literals being read, each with the brace depth it returned to code at
  let i = 0, braces = 0;
  const blank = (a, b) => { for (let k = a; k < b; k++) if (code[k] !== "\n") code[k] = " "; };
  function readString(quote, from) {
    let j = from + 1;
    while (j < n && source[j] !== quote && source[j] !== "\n") j += source[j] === "\\" ? 2 : 1;
    // A quote mark that never closes on its own line is page text (JSX text such as: Can't see), not a string.
    if (source[j] !== quote) return from + 1;
    strings.push({ text: source.slice(from + 1, j), line: line(from) });
    blank(from + 1, j);
    return j + 1;
  }
  function readTemplate(from) {
    let j = from + 1, start = j;
    while (j < n) {
      if (source[j] === "\\") { j += 2; continue; }
      if (source[j] === "`") { strings.push({ text: source.slice(start, j), line: line(start) }); blank(start, j); return j + 1; }
      if (source[j] === "$" && source[j + 1] === "{") {
        strings.push({ text: source.slice(start, j), line: line(start) });
        blank(start, j);
        stack.push(braces);
        braces++;
        return { resume: j + 2 };
      }
      j++;
    }
    return n;
  }
  while (i < n) {
    const c = source[i], d = source[i + 1];
    if (c === "/" && d === "/") { let j = source.indexOf("\n", i); if (j < 0) j = n; blank(i, j); i = j; }
    else if (c === "/" && d === "*") { let j = source.indexOf("*/", i + 2); j = j < 0 ? n : j + 2; blank(i, j); i = j; }
    else if (c === '"' || (c === "'" && !/[A-Za-z0-9]/.test(source[i - 1] || ""))) i = readString(c, i);
    else if (c === "`") {
      const r = readTemplate(i);
      if (typeof r === "object") i = r.resume; else i = r;
    } else if (c === "{") { braces++; i++; }
    else if (c === "}") {
      braces--;
      if (stack.length && stack[stack.length - 1] === braces) {
        stack.pop();
        // back in the template text after ${ ... }
        let j = i + 1, start = j;
        while (j < n) {
          if (source[j] === "\\") { j += 2; continue; }
          if (source[j] === "`") { strings.push({ text: source.slice(start, j), line: line(start) }); blank(start, j); j++; break; }
          if (source[j] === "$" && source[j + 1] === "{") {
            strings.push({ text: source.slice(start, j), line: line(start) });
            blank(start, j);
            stack.push(braces); braces++; j += 2; break;
          }
          j++;
        }
        i = j;
      } else i++;
    } else i++;
  }
  return { strings, code: code.join("") };
}

/** Every problem in one file: { file, line, token, reason }. */
export function checkFile(file, source) {
  const found = [];
  const { strings, code } = scan(source);
  for (const s of strings) {
    s.text.split(/\s+/).forEach((token) => {
      for (const reason of tokenProblems(token)) found.push({ file, line: s.line, token, reason });
    });
  }
  const lineAt = (i) => source.slice(0, i).split("\n").length;
  // Inline style props: style={{ color: "#fff" }}
  for (const m of source.matchAll(/style=\{\{([\s\S]*?)\}\}/g)) {
    if (code.slice(m.index, m.index + 6) !== "style=") continue; // inside a comment or string
    const body = m[1];
    for (const c of body.matchAll(new RegExp(HEX.source + "|" + COLOUR_FN.source + "[^)]*\\)", "g"))) {
      if (/from[ _]/.test(c[0])) continue;
      found.push({ file, line: lineAt(m.index), token: c[0], reason: `a hand-typed colour in an inline style (${c[0]})` });
    }
  }
  // Colour attributes on SVG parts: fill="#EA4335"
  for (const m of source.matchAll(/\b(?:fill|stroke|stopColor|floodColor)="(#[0-9a-fA-F]{3,8})"/g)) {
    found.push({ file, line: lineAt(m.index), token: m[1], reason: `a hand-typed colour in an SVG attribute (${m[1]})` });
  }
  // The same colour can be found twice (a style prop inside an attribute); report each place once.
  const seen = new Set();
  return found.filter((f) => {
    const key = `${f.file}|${f.line}|${f.token}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Check many files at once. sources: { "app/x.tsx": "text" }. allowlist: [{ file, token, reason }].
 * Returns { violations, stale } where stale lists allowlist entries that matched nothing, so the list stays honest.
 */
export function checkSources(sources, allowlist) {
  const used = new Set();
  const violations = [];
  for (const [file, text] of Object.entries(sources)) {
    for (const f of checkFile(file, text)) {
      const idx = allowlist.findIndex((a) => a.file === file && a.token === f.token);
      if (idx >= 0) used.add(idx); else violations.push(f);
    }
  }
  const stale = allowlist.filter((_, i) => !used.has(i));
  return { violations, stale };
}

export function format({ violations, stale }) {
  const lines = violations.map((v) => `  ${v.file}:${v.line}  ${v.token}\n      ${v.reason}`);
  for (const s of stale) lines.push(`  scripts/design-allowlist.json: entry for ${s.file} ${s.token} matches nothing now. Remove it.`);
  return lines.join("\n");
}
