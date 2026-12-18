// Fails when a page file types a size or colour by hand instead of using the site's design settings.
// Run it with `npm run check:design`. The rules are in scripts/design-core.mjs; deliberate exceptions, each with a
// reason, are in scripts/design-allowlist.json. The test suite runs the same check (test/design-check.test.js).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { checkSources, format } from "./design-core.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx|ts)$/.test(name) && !name.endsWith(".d.ts") ? [path] : [];
  });
}

const sources = Object.fromEntries(files(join(root, "app")).map((f) => [relative(root, f), readFileSync(f, "utf8")]));
const { allow } = JSON.parse(readFileSync(join(root, "scripts/design-allowlist.json"), "utf8"));
const result = checkSources(sources, allow);

if (result.violations.length || result.stale.length) {
  console.error("Design check failed. A size or colour is typed by hand, or the allowlist is out of date:\n");
  console.error(format(result));
  console.error("\nUse a theme setting from app/app.css (p-4, text-lamp, rounded-lg), or add the exception with a reason to scripts/design-allowlist.json.");
  process.exit(1);
}
console.log(`Design check passed: ${Object.keys(sources).length} files, ${allow.length} documented exceptions.`);
