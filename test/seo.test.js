// Search engines and AI answer engines: robots.txt, the sitemap, the home page's title and description, and its
// structured data (app/lib/structured-data.ts) in each language, checked against what each built page shows.
import { SELF, env, createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { describe, it, expect } from "vitest";
import worker from "../worker/index.js";
import { LOCALIZED_PAGES, PREFIXED_LOCALES } from "../app/i18n/pages";

const SITE = "https://prospecthorizon.properties";
const BRAND = "Prospect Horizon Properties";
/** Each language's home page. */
const HOMES = ["/", ...PREFIXED_LOCALES.map((prefix) => `/${prefix}`)];

/** Text as React writes it into the page. */
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const unesc = (s) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** The lines of robots.txt that start with "Disallow:", as paths. */
const disallowed = (robots) =>
  robots.split("\n").filter((l) => /^Disallow:/i.test(l)).map((l) => l.replace(/^Disallow:\s*/i, "").trim()).filter(Boolean);

async function homePage(path = "/") {
  const res = await SELF.fetch(`${SITE}${path}`);
  expect(res.status, path).toBe(200);
  return res.text();
}

/** The page's one JSON-LD block, parsed, and its nodes by type. */
function structuredData(html) {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  expect(blocks.length).toBe(1);
  const data = JSON.parse(blocks[0][1]);
  const byType = Object.fromEntries(data["@graph"].map((node) => [node["@type"], node]));
  return { data, byType };
}

describe("robots.txt", () => {
  it("lets every crawler read the site and points to the sitemap", async () => {
    const res = await SELF.fetch(`${SITE}/robots.txt`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/plain");
    expect(res.headers.get("X-Robots-Tag")).toBeNull();
    const robots = await res.text();
    expect(robots).toContain("User-agent: *");
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    expect(disallowed(robots)).not.toContain("/");
    expect(disallowed(robots)).toContain("/api/");
  });

  it("leaves the noindex pages readable, so crawlers can see their noindex", async () => {
    const robots = await (await SELF.fetch(`${SITE}/robots.txt`)).text();
    for (const path of ["/vendors", "/vendors/sign-in", "/owners", "/tenants", "/account/action"]) {
      expect(disallowed(robots).filter((rule) => path.startsWith(rule)), path).toEqual([]);
      const res = await SELF.fetch(`${SITE}${path}`);
      expect(res.headers.get("X-Robots-Tag"), path).toBe("noindex, nofollow");
    }
  });

  it("blocks everything on staging", async () => {
    const ctx = createExecutionContext();
    const res = await worker.fetch(new Request("https://stag.prospecthorizon.properties/robots.txt"), { ...env, ENVIRONMENT: "staging" }, ctx);
    await waitOnExecutionContext(ctx);
    expect(res.status).toBe(200);
    const robots = await res.text();
    expect(disallowed(robots)).toEqual(["/"]);
    expect(robots).not.toContain("Sitemap:");
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });

  it("the old domain's robots.txt moves with the site", async () => {
    const res = await SELF.fetch("https://zuopropertymanagement.com/robots.txt", { redirect: "manual" });
    expect(res.status).toBe(301);
    expect(res.headers.get("Location")).toBe(`${SITE}/robots.txt`);
  });
});

describe("sitemap.xml", () => {
  it("lists only pages that may be listed, each its own canonical address", async () => {
    const res = await SELF.fetch(`${SITE}/sitemap.xml`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("xml");
    const xml = await res.text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    // Every translated page, in every language: "/" is /, /zh and /es.
    const expected = LOCALIZED_PAGES.flatMap((page) =>
      ["", ...PREFIXED_LOCALES.map((prefix) => `/${prefix}`)].map((pre) => SITE + (page === "/" ? pre || "/" : pre + page))
    );
    expect([...locs].sort()).toEqual([...expected].sort());
    const robots = await (await SELF.fetch(`${SITE}/robots.txt`)).text();
    for (const loc of locs) {
      const page = await SELF.fetch(loc);
      expect(page.status, loc).toBe(200);
      expect(page.headers.get("X-Robots-Tag"), loc).toBeNull();
      const html = await page.text();
      expect(html, loc).not.toMatch(/<meta name="robots" content="[^"]*noindex/);
      expect(html, loc).toContain(`<link rel="canonical" href="${loc}"/>`);
      const path = new URL(loc).pathname;
      expect(disallowed(robots).filter((rule) => path.startsWith(rule)), loc).toEqual([]);
    }
  });
});

describe("home page title and description", () => {
  it("leads with what people search for, then the name", async () => {
    const html = await homePage();
    const title = unesc(html.match(/<title>([^<]*)<\/title>/)[1]);
    expect(title.toLowerCase()).toContain("property management");
    expect(title.endsWith(BRAND)).toBe(true);
  });

  it("has a description short enough to show in full", async () => {
    const html = await homePage();
    const description = unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]);
    // Search results cut descriptions at about 160 characters.
    expect(description.length).toBeLessThanOrEqual(170);
    expect(description).toMatch(/no monthly fee/i);
  });
});

describe("home page structured data", () => {
  for (const path of HOMES) {
    it(`${path} describes the site, the business, its founder, the service and the FAQ`, async () => {
      const { data, byType } = structuredData(await homePage(path));
      expect(data["@context"]).toBe("https://schema.org");
      for (const type of ["WebSite", "Organization", "Person", "Service", "FAQPage"]) expect(byType[type], type).toBeTruthy();
      expect(byType.Organization.name).toBe(BRAND);
      expect(byType.Organization.url).toBe(`${SITE}/`);
      expect(byType.Organization.alternateName).toContain("Zuo Property Management");
      expect(byType.Service.provider["@id"]).toBe(byType.Organization["@id"]);
      expect(byType.Organization.founder["@id"]).toBe(byType.Person["@id"]);
      // Every reference points to a node in the page.
      const ids = new Set(data["@graph"].map((n) => n["@id"]));
      for (const [, ref] of JSON.stringify(data).matchAll(/"@id":"([^"]+)"/g)) expect(ids.has(ref), ref).toBe(true);
    });

    it(`${path}: every sentence is the page's own, in its language`, async () => {
      const html = await homePage(path);
      const { byType } = structuredData(html);
      const lang = html.match(/<html lang="([^"]+)"/)[1];
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"\/>/)[1];
      expect(byType.FAQPage.inLanguage).toBe(lang);
      expect(byType.FAQPage.url).toBe(canonical);

      const questions = byType.FAQPage.mainEntity;
      expect(questions.length).toBeGreaterThanOrEqual(5);
      for (const q of questions) {
        expect(html, q.name).toContain(`<h3>${esc(q.name)}</h3>`);
        expect(html, q.name).toContain(esc(q.acceptedAnswer.text));
      }
      const h1 = unesc(html.match(/<h1[^>]*>([^<]*)<\/h1>/)[1]);
      expect(byType.Organization.slogan).toBe(h1);
      const description = unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]);
      expect(byType.Organization.description).toBe(description);
      expect(html).toContain(esc(byType.Person.description));
      expect(html).toContain(esc(byType.Service.description));
      const title = unesc(html.match(/<title>([^<]*)<\/title>/)[1]);
      expect(title).toContain(byType.Service.name);
      expect(byType.Organization.image).toBe(html.match(/<meta property="og:image" content="([^"]+)"/)[1]);
    });
  }

  it("the Chinese and Spanish data is not the English data", async () => {
    const english = structuredData(await homePage("/")).byType;
    for (const path of HOMES.filter((p) => p !== "/")) {
      const other = structuredData(await homePage(path)).byType;
      expect(other.FAQPage.mainEntity[0].name, path).not.toBe(english.FAQPage.mainEntity[0].name);
      expect(other.Service.description, path).not.toBe(english.Service.description);
      expect(other.Organization["@id"], path).toBe(english.Organization["@id"]);
    }
  });

  it("the areas, phone and logo match the page", async () => {
    const html = await homePage();
    const { byType } = structuredData(html);
    // The areas the English hero names, and each area in the data is one of them.
    const shown = ["New York City", "Tri-State area", "Greater Atlanta", "Greater Toronto"];
    const where = unesc(html.match(/<p class="where[^"]*">([^<]*)<\/p>/)[1]);
    for (const area of shown) expect(where, area).toContain(area);
    for (const place of byType.Organization.areaServed) {
      expect(shown.some((area) => place.name.includes(area)), place.name).toBe(true);
    }
    expect(byType.Service.areaServed).toEqual(byType.Organization.areaServed);

    expect(html).toContain(`href="sms:${byType.Organization.telephone}"`);

    const logo = await SELF.fetch(byType.Organization.logo.url);
    expect(logo.status).toBe(200);
    expect(logo.headers.get("Content-Type")).toBe("image/png");
  });
});
