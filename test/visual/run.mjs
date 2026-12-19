// Looks at the real pages in a real browser: takes a picture of each page and state, compares it with the saved
// picture (a "baseline"), and checks it for accessibility problems with axe. Run it with `npm run test:visual`;
// `npm run test:visual -- --update` replaces the baselines. How to read a failure: test/visual/README.md.
//
// It needs Chrome and the built site (build/client). It starts the site on a local port with
// `wrangler dev --local --var ENVIRONMENT:staging`, and stops it when it finishes.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const BASELINES = join(here, "baselines");
const OUTPUT = join(here, "output");

const args = process.argv.slice(2);
const update = args.includes("--update");
const port = Number(process.env.VISUAL_PORT || (args.find((a) => a.startsWith("--port="))?.split("=")[1]) || 8903);
const chromePath = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const origin = `http://localhost:${port}`;

// A picture fails when more than this share of its pixels differ (after pixelmatch's own per-pixel tolerance).
const MAX_DIFF_SHARE = 0.002;
const PIXEL_TOLERANCE = 0.1;

// The pages and states. Each "view" is a page at a size and colour setting.
const PAGES = [
  { name: "home", path: "/" },
  { name: "home-zh", path: "/zh" },
  { name: "home-es", path: "/es" },
  { name: "vendors", path: "/vendors" },
  { name: "vendors-invited", path: "/vendors?job=demo-gutter&k=demo" },
  { name: "vendors-sign-in", path: "/vendors/sign-in" },
  { name: "owners", path: "/owners" },
  { name: "tenants", path: "/tenants" },
  { name: "reference", path: "/reference" },
];
const VIEWS = [
  { label: "1280-light", width: 1280, height: 900, scheme: "light" },
  { label: "390-dark", width: 390, height: 844, scheme: "dark" },
];

// One made-up job, so the vendors page always shows the same times. The real list changes with the date
// (GET /api/jobs gives tomorrow onwards), which would make every picture differ every day.
const DAYS = ["Monday, Jan 11", "Tuesday, Jan 12", "Wednesday, Jan 13"].map((label, i) => ({
  date: `2027-01-${11 + i}`,
  label,
  windows: [["8:00 to 10:00 AM", true], ["10:00 AM to 12:00 PM", false], ["12:00 to 2:00 PM", false], ["2:00 to 4:00 PM", i === 1]].map(([w, best], k) => ({
    start: `2027-01-${11 + i}T${String(13 + 2 * k).padStart(2, "0")}:00:00Z`,
    end: `2027-01-${11 + i}T${String(15 + 2 * k).padStart(2, "0")}:00:00Z`,
    label: w,
    best,
  })),
}));
const jobFor = (invited) => ({
  ok: true,
  jobs: [
    {
      slug: "demo-gutter",
      title: "Gutter repair",
      trade: "Gutter repair",
      city: "Exampleville",
      state: "NY",
      zip: "12345",
      zone: "Eastern time",
      invited,
      street: invited ? "12 Example Street" : undefined,
      access_notes: invited ? "Made-up note: ring the bell twice." : undefined,
      days: DAYS,
    },
  ],
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

// ---------- start the site ----------

let site;
let stateDir;
function stopSite() {
  if (site?.pid) {
    try { process.kill(-site.pid, "SIGTERM"); } catch { /* already gone */ }
    site = null;
  }
  if (stateDir) { rmSync(stateDir, { recursive: true, force: true }); stateDir = null; }
}
process.on("exit", stopSite);
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { stopSite(); process.exit(130); });

async function startSite() {
  if (!existsSync(join(root, "build/client/index.html"))) {
    log("No build found, building the site first (npm run build)...");
    const b = spawnSync("npx", ["react-router", "build"], { cwd: root, stdio: "inherit" });
    if (b.status !== 0) throw new Error("The build failed.");
  }
  stateDir = mkdtempSync(join(tmpdir(), "visual-wrangler-"));
  const wrangler = join(root, "node_modules/wrangler/bin/wrangler.js");
  let output = "";
  site = spawn(
    process.execPath,
    [wrangler, "dev", "--local", "--var", "ENVIRONMENT:staging", "--port", String(port), "--inspector-port", String(port + 1000), "--persist-to", stateDir],
    { cwd: root, detached: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" } }
  );
  site.stdout.on("data", (d) => (output += d));
  site.stderr.on("data", (d) => (output += d));
  for (let i = 0; i < 120; i++) {
    if (site.exitCode !== null) break;
    try {
      const res = await fetch(origin + "/reference");
      if (res.ok) return;
    } catch { /* not up yet */ }
    await wait(500);
  }
  throw new Error(`The site did not start on port ${port}.\n${output.slice(-2000)}`);
}

// ---------- one picture and one accessibility check ----------

async function visit(browser, pageDef, view) {
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: view.width, height: view.height, deviceScaleFactor: 1 });
    await page.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: view.scheme },
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const url = req.url();
      if (url.startsWith("data:") || url.startsWith("blob:")) return req.continue();
      if (!url.startsWith(origin)) return req.abort(); // no analytics, no outside fonts: the pictures never depend on them
      const u = new URL(url);
      if (u.pathname === "/api/jobs") {
        return req.respond({ status: 200, contentType: "application/json", body: JSON.stringify(jobFor(req.headers()["x-invite-key"] === "demo")) });
      }
      return req.continue();
    });
    // The same "random" numbers every time, so nothing on the page shuffles between runs.
    await page.evaluateOnNewDocument(() => {
      let seed = 42;
      Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    });
    await page.goto(origin + pageDef.path, { waitUntil: "networkidle0", timeout: 30000 });
    await page.addStyleTag({
      content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}",
    });
    await page.evaluate(() => document.fonts.ready);
    // Walk down the page so anything that waits to be scrolled into view has shown, then back to the top.
    await page.evaluate(async () => {
      const step = window.innerHeight;
      for (let y = 0; y < document.body.scrollHeight; y += step) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
      window.scrollTo(0, 0);
    });
    await wait(300);
    const png = Buffer.from(await page.screenshot({ fullPage: true, type: "png" }));
    await page.evaluate(axeSource);
    const axeResult = await page.evaluate(() => window.axe.run(document, { resultTypes: ["violations"] }));
    return { png, violations: axeResult.violations };
  } finally {
    await page.close();
  }
}

function compare(name, actual) {
  const file = join(BASELINES, `${name}.png`);
  if (!existsSync(file)) return { ok: false, why: "no baseline yet (run with --update to create it)" };
  const base = PNG.sync.read(readFileSync(file));
  const now = PNG.sync.read(actual);
  if (base.width !== now.width || base.height !== now.height) {
    writeFileSync(join(OUTPUT, `${name}.actual.png`), actual);
    return { ok: false, why: `page size changed: ${base.width}x${base.height} before, ${now.width}x${now.height} now (actual picture saved)` };
  }
  const diff = new PNG({ width: base.width, height: base.height });
  const count = pixelmatch(base.data, now.data, diff.data, base.width, base.height, { threshold: PIXEL_TOLERANCE });
  const share = count / (base.width * base.height);
  if (share > MAX_DIFF_SHARE) {
    writeFileSync(join(OUTPUT, `${name}.actual.png`), actual);
    writeFileSync(join(OUTPUT, `${name}.diff.png`), PNG.sync.write(diff));
    return { ok: false, why: `${count} pixels differ (${(share * 100).toFixed(2)}% of the picture; the limit is ${MAX_DIFF_SHARE * 100}%). See output/${name}.diff.png` };
  }
  return { ok: true };
}

// ---------- run everything ----------

async function main() {
  if (!existsSync(chromePath)) throw new Error(`Chrome not found at ${chromePath}. Set CHROME_PATH.`);
  mkdirSync(BASELINES, { recursive: true });
  rmSync(OUTPUT, { recursive: true, force: true });
  mkdirSync(OUTPUT, { recursive: true });

  await startSite();
  const profile = mkdtempSync(join(tmpdir(), "visual-chrome-"));
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    userDataDir: profile,
    args: ["--no-first-run", "--no-default-browser-check", "--disable-gpu", "--font-render-hinting=none", "--force-color-profile=srgb"],
  });

  const failures = [];
  let checked = 0;
  try {
    for (const pageDef of PAGES) {
      for (const view of VIEWS) {
        const name = `${pageDef.name}-${view.label}`;
        const { png, violations } = await visit(browser, pageDef, view);
        checked++;
        const problems = [];
        if (update) {
          writeFileSync(join(BASELINES, `${name}.png`), png);
        } else {
          const c = compare(name, png);
          if (!c.ok) problems.push(`picture: ${c.why}`);
        }
        for (const v of violations) {
          const where = v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ");
          problems.push(`accessibility (${v.impact}): ${v.id}: ${v.help}. ${v.nodes.length} place(s), e.g. ${where}`);
        }
        log(`${problems.length ? "FAIL" : update ? "saved" : "ok  "}  ${name}`);
        for (const p of problems) { log(`      ${p}`); failures.push(`${name}: ${p}`); }
      }
    }
  } finally {
    await browser.close();
    rmSync(profile, { recursive: true, force: true });
    stopSite();
  }

  if (update) {
    // Drop pictures for pages that are no longer in the list.
    const keep = new Set(PAGES.flatMap((p) => VIEWS.map((v) => `${p.name}-${v.label}.png`)));
    for (const f of readdirSync(BASELINES)) if (f.endsWith(".png") && !keep.has(f)) rmSync(join(BASELINES, f));
    log(`\nBaselines rewritten for ${checked} views.${failures.length ? " Accessibility problems above still count as failures." : ""}`);
  }
  if (failures.length) {
    log(`\n${failures.length} problem(s). ${update ? "" : "Pictures of the changes are in test/visual/output/."}`);
    process.exit(1);
  }
  log(`\nAll ${checked} views match and pass the accessibility check.`);
}

main().catch((e) => { console.error(e); stopSite(); process.exit(1); });
