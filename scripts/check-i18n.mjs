// Lists every Chinese (zh) and Spanish (es) message that is still the English one. Run it with
// `node scripts/check-i18n.mjs`. By default it only reports, so the build stays green while translators work.
// Translators turn on the strict mode when a language is done: `node scripts/check-i18n.mjs --strict` (or
// I18N_STRICT=1) exits with an error when any value is still English or any key is missing.
//
// Node reads the message files directly (they import nothing at run time). The rules are in scripts/i18n-core.mjs.
import { en } from "../app/i18n/messages/en.ts";
import { zh } from "../app/i18n/messages/zh.ts";
import { es } from "../app/i18n/messages/es.ts";
import { KEEP_ENGLISH } from "../app/i18n/keep-english.ts";
import { flatten, report, untranslated } from "./i18n-core.mjs";

const strict = process.argv.includes("--strict") || process.env.I18N_STRICT === "1";
const total = Object.keys(flatten(en)).length;

let problems = 0;
for (const [language, messages] of [["zh", zh], ["es", es]]) {
  const result = untranslated(en, messages, KEEP_ENGLISH);
  problems += result.same.length + result.missing.length;
  console.log(report(language, result, total));
}
// Home page sections: every file in app/i18n/messages/home/ exports one { en, zh, es } object (see app/i18n/useMessages.ts).
import { readdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
const homeDir = fileURLToPath(new URL("../app/i18n/messages/home/", import.meta.url));
for (const file of readdirSync(homeDir).filter((f) => f.endsWith(".ts")).sort()) {
  const mod = await import(pathToFileURL(homeDir + file).href);
  for (const [name, group] of Object.entries(mod)) {
    if (!group || typeof group !== "object" || !("en" in group) || !("zh" in group) || !("es" in group)) continue;
    const groupTotal = Object.keys(flatten(group.en)).length;
    for (const language of ["zh", "es"]) {
      const result = untranslated(group.en, group[language], KEEP_ENGLISH);
      problems += result.same.length + result.missing.length;
      console.log(report(`${language} (home/${file} ${name})`, result, groupTotal));
    }
  }
}
if (strict && problems) {
  console.error(`\n${problems} problem(s). Strict mode is on, so this fails.`);
  process.exit(1);
}
console.log(strict ? "\nStrict mode: every value is translated." : "\nReport only (add --strict to fail on these).");
