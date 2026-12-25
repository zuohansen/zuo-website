// The translation check's rules, as plain functions with no file access, so the command line script
// (scripts/check-i18n.mjs) and the test (test/i18n.test.js, which runs inside the Workers runtime) share them.
//
// It lists every value in zh and es that is still exactly the English one, which means nobody has translated it yet.
// It leaves out values that are never translated: only a kept-English name, a number, a web address or punctuation.

/** Every string in a messages object, by path: "footer.links.how" → "How it works". A function (a message with a
 *  name in it) counts as its source text, so a copied function is still "the same as English". */
export function flatten(value, path = "", out = {}) {
  if (typeof value === "function") out[path] = String(value);
  else if (typeof value === "string") out[path] = value;
  else if (value && typeof value === "object") for (const [key, v] of Object.entries(value)) flatten(v, path ? `${path}.${key}` : key, out);
  return out;
}

/** True when the value has no words to translate: nothing is left after taking out the kept names, web addresses,
 *  numbers, punctuation and symbols. */
export function isNeverTranslated(value, keepEnglish) {
  let rest = value;
  for (const name of [...keepEnglish].sort((a, b) => b.length - a.length)) rest = rest.split(name).join(" ");
  rest = rest.replace(/https?:\/\/\S+/g, " ").replace(/[\p{N}\p{P}\p{S}\p{Z}\s]+/gu, "");
  return rest === "";
}

/** The values of `translated` that still match `english`, as `{ path, value }`. Keys missing from either side are
 *  reported as `missing` (TypeScript catches those too; this is for the report). */
export function untranslated(english, translated, keepEnglish) {
  const en = flatten(english);
  const tr = flatten(translated);
  const same = [];
  const missing = [];
  for (const [path, value] of Object.entries(en)) {
    if (!(path in tr)) missing.push(path);
    else if (tr[path] === value && !isNeverTranslated(value, keepEnglish)) same.push({ path, value });
  }
  return { same, missing };
}

/** The report for one language, as lines of text. */
export function report(language, result, total) {
  const lines = [`${language}: ${result.same.length} of ${total} values are still English${result.missing.length ? `, ${result.missing.length} keys missing` : ""}.`];
  for (const { path, value } of result.same) lines.push(`  ${path}: ${value.length > 70 ? `${value.slice(0, 67)}...` : value}`);
  for (const path of result.missing) lines.push(`  ${path}: MISSING`);
  return lines.join("\n");
}
