// Makes the link-preview picture, public/og/prospect-horizon.png (1200 × 630): the home hero's night street, the brand
// mark and name, and today's headline. It is not part of the site build; run it by hand when the hero's colours, the
// street or the headline change, then commit the new PNG:
//
//   node app/lib/share-image.mjs
//
// Needs Node 23.6 or newer (it reads app/home/hero-scene.ts directly) and Google Chrome on a Mac. The colours are
// copied from app/app.css; the stars, houses and lit windows come from app/home/hero-scene.ts, so the picture matches
// the hero. The fonts are the site's own, from public/fonts.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { GROUND, HOUSES, STARS, WINDOWS, WINDOWS_ON } from "../home/hero-scene.ts";

const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const fontsUrl = pathToFileURL(join(root, "public/fonts")).href;
const out = join(root, "public/og/prospect-horizon.png");
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const HEADLINE = "No monthly fee. No markups. We get paid only when we save you money.";

// Colours from app/app.css.
const C = { night: "#0c1828", ink: "#eef2f7", muted: "#a9b6c8", skyTop: "#070f1a", skyLow: "#1d3654", house: "#050b14", off: "#18273b", lamp: "#f2a84b" };

const stars = STARS.map((s) => `<i style="left:${s.left};top:${(parseFloat(s.top) * 0.9).toFixed(2)}%;width:${s.size}px;height:${s.size}px;opacity:${s.size > 2 ? 0.8 : 0.55}"></i>`).join("");

const street = HOUSES.map((h) => {
  const wins = WINDOWS.slice(h.firstWin, h.firstWin + h.winCount)
    .map((w, j) => `<rect x="${w.x}" y="${w.y}" width="18" height="${w.height}" rx="1.5" fill="${WINDOWS_ON[h.firstWin + j] ? C.lamp : C.off}"/>`)
    .join("");
  const chimney = h.chimney ? `<rect x="${h.chimney.x}" y="${h.chimney.y}" width="12" height="${h.chimney.height}"/>` : "";
  const roof = h.gable ? `<polygon points="${h.gable}"/>` : h.parapet ? `<rect x="${h.parapet.x}" y="${h.parapet.y}" width="${h.parapet.width}" height="${h.parapet.height}"/>` : "";
  return `<g><g fill="${C.house}"><rect x="${h.body.x}" y="${h.body.y}" width="${h.body.width}" height="${h.body.height}"/>${roof}${chimney}</g>${wins}</g>`;
}).join("");

const mark = `<svg width="46" height="54" viewBox="0 0 24 28" fill="none" stroke="${C.lamp}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
<path d="M1.4 2.2h21.2v2.8H1.4z" fill="${C.lamp}" stroke="none"/><g fill="${C.lamp}" stroke="none">
<rect x="3" y="4.8" width="1.6" height="1.5"/><rect x="11.2" y="4.8" width="1.6" height="1.5"/><rect x="19.4" y="4.8" width="1.6" height="1.5"/>
<rect x="6.4" y="8.4" width="3.2" height="5" rx="0.3"/><rect x="14.4" y="8.4" width="3.2" height="5" rx="0.3"/><rect x="6.4" y="15.2" width="3.2" height="5.8" rx="0.3"/>
<rect x="6.4" y="23.2" width="3.2" height="2" rx="0.3"/><rect x="13.6" y="21.4" width="5" height="1.5" rx="0.3"/><rect x="12.9" y="23.2" width="6.4" height="1.5" rx="0.3"/><rect x="12.2" y="25" width="7.8" height="1.5" rx="0.3"/></g>
<path d="M3.4 6.2v20.3M20.6 6.2v20.3M0.8 26.5h22.4M14.2 20.4v-3.7a1.9 1.9 0 0 1 3.8 0v3.7"/></svg>`;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:"Source Serif 4";font-weight:400 700;src:url(${fontsUrl}/source-serif-4-latin-opsz-normal.woff2) format("woff2")}
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;overflow:hidden;background:${C.night}}
.card{position:relative;width:1200px;height:630px;overflow:hidden;color:${C.ink};font-family:"Source Serif 4",Georgia,serif;
  background:linear-gradient(180deg,${C.skyTop} 0%,${C.night} 48%,${C.skyLow} 100%)}
.stars i{position:absolute;border-radius:50%;background:${C.ink}}
.glow{position:absolute;left:-10%;right:-10%;bottom:-30%;height:75%;background:radial-gradient(ellipse at 50% 100%,rgba(242,168,75,.5),rgba(242,168,75,0) 65%);opacity:.7}
svg.street{position:absolute;left:0;bottom:0;width:1200px;height:270px}
.brand{position:absolute;left:72px;top:60px;display:flex;align-items:center;gap:20px;font-size:34px;font-weight:600;letter-spacing:-.005em}
h1{position:absolute;left:72px;top:176px;width:930px;font-size:70px;line-height:1.1;font-weight:600;letter-spacing:-.015em;text-wrap:balance}
</style></head><body><div class="card">
<div class="stars">${stars}</div><div class="glow"></div>
<svg class="street" viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice">${street}<rect x="0" y="${GROUND - 4}" width="1600" height="4" fill="${C.house}"/></svg>
<div class="brand">${mark}<span>Prospect Horizon Properties</span></div>
<h1>${HEADLINE}</h1>
</div></body></html>`;

const dir = mkdtempSync(join(tmpdir(), "og-"));
const page = join(dir, "share.html");
writeFileSync(page, html);
execFileSync(
  CHROME,
  ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1200,630", `--user-data-dir=${join(dir, "profile")}`, "--virtual-time-budget=3000", `--screenshot=${out}`, pathToFileURL(page).href],
  { stdio: "inherit" },
);
console.log("Wrote", out);
