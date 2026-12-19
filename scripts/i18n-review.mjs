// Writes a side-by-side review of the translations, one Markdown file per language, for Hansen to read:
//   node scripts/i18n-review.mjs <output-folder>
// Rows: section, English, translation. Shared chrome comes from app/i18n/messages/{en,zh,es}.ts and each home page
// section from app/i18n/messages/home/*.ts. Functions (messages with a value in them) are shown with "{value}".
import { readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { en } from "../app/i18n/messages/en.ts";
import { zh } from "../app/i18n/messages/zh.ts";
import { es } from "../app/i18n/messages/es.ts";

const out = process.argv[2] || ".";
const SAMPLE = ["{value}", "{value2}", "{value3}"];

function flat(value, path = "", rows = {}) {
  if (typeof value === "function") rows[path] = String(value(...SAMPLE));
  else if (typeof value === "string") rows[path] = value;
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) flat(v, path ? `${path}.${k}` : k, rows);
  return rows;
}
const cell = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");

const groups = [["Header, footer, switch, page not found", en, zh, es]];
const homeDir = fileURLToPath(new URL("../app/i18n/messages/home/", import.meta.url));
const order = ["hero", "problems", "how", "results", "tenants", "pricing", "about", "contact"];
const files = readdirSync(homeDir).filter((f) => f.endsWith(".ts"))
  .sort((a, b) => (order.indexOf(a.replace(".ts", "")) + 99) % 99 - (order.indexOf(b.replace(".ts", "")) + 99) % 99);
for (const file of files) {
  const mod = await import(pathToFileURL(homeDir + file).href);
  for (const group of Object.values(mod)) {
    if (group && typeof group === "object" && "en" in group && "zh" in group && "es" in group)
      groups.push([`Home page: ${file.replace(".ts", "")}`, group.en, group.zh, group.es]);
  }
}

for (const [code, title, index] of [["zh", "Chinese", 2], ["es", "Spanish", 3]]) {
  const lines = [`Every line of the translated home page, English next to ${title}, for review. Generated from the site's message files.`, ""];
  for (const g of groups) {
    const a = flat(g[1]);
    const b = flat(g[index]);
    lines.push(`## ${g[0]}`, "", `| English | ${title} |`, "|---|---|");
    for (const [path, english] of Object.entries(a)) lines.push(`| ${cell(english)} | ${cell(b[path] ?? "(missing)")} |`);
    lines.push("");
  }
  writeFileSync(`${out}/review-${code}.md`, lines.join("\n"));
  console.log(`wrote ${out}/review-${code}.md`);
}
