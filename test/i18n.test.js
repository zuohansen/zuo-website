// The three languages. Only the logged-out marketing experience is translated: the home page (with its contact form)
// and the page-not-found page. Checks: the home page answers 200 in each language with the right <html lang> and
// hreflang links; the Worker sends a visitor to the language they chose or their browser asks for, on the home page
// only; every other page stays English, has no /zh or /es copy and is never redirected; an unknown /zh/… or /es/…
// address gets that language's page-not-found page; and the contact form tells Hansen the visitor's language. Also the
// translation report: it lists what is still English in zh and es, and fails only in strict mode.
import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { call } from "./helpers.js";
import { LOCALIZED_PAGES, prerenderPaths } from "../app/i18n/pages.ts";
import { en } from "../app/i18n/messages/en.ts";
import { zh } from "../app/i18n/messages/zh.ts";
import { es } from "../app/i18n/messages/es.ts";
import { KEEP_ENGLISH } from "../app/i18n/keep-english.ts";
import { aboutMessages } from "../app/i18n/messages/home/about.ts";
import { contactMessages } from "../app/i18n/messages/home/contact.ts";
import { heroMessages } from "../app/i18n/messages/home/hero.ts";
import { howMessages } from "../app/i18n/messages/home/how.ts";
import { pricingMessages } from "../app/i18n/messages/home/pricing.ts";
import { problemsMessages } from "../app/i18n/messages/home/problems.ts";
import { resultsMessages } from "../app/i18n/messages/home/results.ts";
import { tenantsMessages } from "../app/i18n/messages/home/tenants.ts";
import { flatten, report, untranslated } from "../scripts/i18n-core.mjs";

const SITE = "https://prospecthorizon.properties";
const HTML = { Accept: "text/html,application/xhtml+xml" };

// The translators turn this on when a language is finished; then any value still the English one fails this test.
const STRICT = true; // every language is complete (Hansen's home page, 2026-12-18): new English must be translated too

// Every page that stays English only: the vendor and portal pages, and the design reference.
const ENGLISH_ONLY = ["/vendors", "/vendors/sign-in", "/vendors/account", "/vendors/continue", "/visits/confirm", "/owners", "/tenants", "/tenants/invite", "/account/action", "/reference"];

const alternate = (html, hreflang, href) =>
  new RegExp(`<link rel="alternate" hreflang="${hreflang}" href="${href.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}"\\s*/?>`, "i").test(html);

describe("the translated pages", () => {
  it("are the home page only, plus each language's page-not-found page", () => {
    expect(LOCALIZED_PAGES).toEqual(["/"]);
    expect(prerenderPaths().filter((p) => /^\/(zh|es)(\/|$)/.test(p))).toEqual(["/zh", "/zh/404", "/es", "/es/404"]);
  });

  for (const [address, lang] of [["/", "en"], ["/zh", "zh-Hans"], ["/es", "es-MX"]]) {
    it(`${address} answers 200 with <html lang="${lang}"> and links to the other languages`, async () => {
      const res = await call(address);
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(html).toContain(`<html lang="${lang}"`);
      expect(alternate(html, "en", SITE + "/"), "en").toBe(true);
      expect(alternate(html, "zh-Hans", SITE + "/zh"), "zh-Hans").toBe(true);
      expect(alternate(html, "es", SITE + "/es"), "es").toBe(true);
      expect(alternate(html, "x-default", SITE + "/"), "x-default").toBe(true);
    });
  }

  it("the language switch is on the home page, in the header, the phone menu and the footer", async () => {
    const html = await (await call("/zh")).text();
    expect(html).toContain("language-switch");
    expect(html).toContain('<span lang="zh-Hans" class="font-sans">中文</span>');
    expect(html).toContain("footer-languages");
    expect(html).toContain('id="nav-language"');
    expect(html).toMatch(/<a href="\/"[^>]*lang="en"/);
    expect(html).toMatch(/<a href="\/zh"[^>]*aria-current="true"/);
    expect(html).toMatch(/<a href="\/es"[^>]*lang="es-MX"/);
  });

  it("the Chinese home page links to the English vendor and sign-in pages", async () => {
    const html = await (await call("/zh")).text();
    expect(html).toContain('href="/vendors"');
    expect(html).toContain('href="/owners"');
    expect(html).not.toContain('href="/zh/vendors"');
  });

  it("the preview tags are per language, on the home page", async () => {
    const html = await (await call("/zh")).text();
    expect(html).toContain('<meta property="og:locale" content="zh_CN"/>');
    expect(html).toContain('<meta property="og:url" content="https://prospecthorizon.properties/zh"/>');
  });
});

describe("every other page stays English only", () => {
  for (const path of ENGLISH_ONLY) {
    it(`${path} has no language switch, no hreflang links and no /zh or /es copy`, async () => {
      const res = await call(path.startsWith("/vendors/continue") || path.startsWith("/visits/confirm") ? `${path}?t=${"A".repeat(43)}` : path, { headers: HTML });
      if (res.headers.get("Content-Type")?.includes("text/html")) {
        const html = await res.text();
        expect(html, path).toContain('<html lang="en"');
        expect(html, path).not.toContain("language-switch");
        expect(html, path).not.toContain("footer-languages");
        expect(html, path).not.toContain("og:locale");
        expect(html, path).not.toMatch(/rel="alternate" hreflang/i);
      }
      for (const prefix of ["/zh", "/es"]) {
        const copy = await call(prefix + path);
        expect(copy.status, prefix + path).toBe(404);
        expect(await copy.text()).toContain(prefix === "/zh" ? '<html lang="zh-Hans"' : '<html lang="es-MX"');
      }
    });
  }
});

describe("page not found in each language", () => {
  for (const path of ["/zh/unknown", "/zh/vendors", "/zh/vendors/nothing-here", "/zh/reference", "/zh/404", "/es/unknown", "/es/owners", "/es/404"]) {
    it(`${path} answers 404 with that language's page`, async () => {
      const res = await call(path);
      expect(res.status).toBe(404);
      expect(res.headers.get("Content-Type")).toContain("text/html");
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      const html = await res.text();
      expect(html).toContain(path.startsWith("/zh") ? '<html lang="zh-Hans"' : '<html lang="es-MX"');
      expect(html).toContain("noindex");
      expect(html).toContain("language-switch");
      expect(html).not.toContain("posthog");
    });
  }
  it("English keeps its own 404, which also has the switch", async () => {
    const res = await call("/no-such-page");
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain('<html lang="en"');
    expect(html).toContain("language-switch");
  });
});

describe("choosing the language", () => {
  const go = (path, { cookie, language, accept = HTML.Accept } = {}) =>
    call(path, { headers: { ...(accept ? { Accept: accept } : {}), ...(language ? { "Accept-Language": language } : {}) }, cookie });
  const sentTo = (res) => (res.status === 302 ? res.headers.get("Location") : null);

  it("sends a browser that asks for Chinese or Spanish to that language's home page", async () => {
    expect(sentTo(await go("/", { language: "zh-CN,zh;q=0.9,en;q=0.8" }))).toBe("/zh");
    expect(sentTo(await go("/", { language: "zh-TW" }))).toBe("/zh");
    expect(sentTo(await go("/", { language: "es-MX,es;q=0.9" }))).toBe("/es");
    expect(sentTo(await go("/", { language: "es" }))).toBe("/es");
    expect(sentTo(await go("/", { language: "ZH" }))).toBe("/zh");
  });

  it("picks by q-value, and the first language the site has", async () => {
    expect(sentTo(await go("/", { language: "es;q=0.4,zh;q=0.9" }))).toBe("/zh");
    expect(sentTo(await go("/", { language: "fr,es;q=0.5" }))).toBe("/es");
    expect(sentTo(await go("/", { language: "en-US,en;q=0.9,es;q=0.8" }))).toBeNull();
    expect(sentTo(await go("/", { language: "zh;q=0,es;q=0.1" }))).toBe("/es");
  });

  it("serves English to everyone else, and to a request with no language", async () => {
    for (const language of ["en-US,en;q=0.9", "fr-FR,fr;q=0.9", "de", "*", undefined]) {
      const res = await go("/", { language });
      expect(res.status, String(language)).toBe(200);
      expect(await res.text()).toContain('<html lang="en"');
    }
  });

  it("follows the ph_lang cookie before the browser's language", async () => {
    expect(sentTo(await go("/", { cookie: "ph_lang=zh" }))).toBe("/zh");
    expect(sentTo(await go("/", { cookie: "ph_lang=es", language: "zh-CN" }))).toBe("/es");
    expect(sentTo(await go("/", { cookie: "a=b; ph_lang=zh; c=d" }))).toBe("/zh");
    // English chosen on purpose: stay in English whatever the browser asks for.
    const res = await go("/", { cookie: "ph_lang=en", language: "zh-CN,zh;q=0.9" });
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('<html lang="en"');
    // A cookie that isn't one of the three is ignored.
    expect(sentTo(await go("/", { cookie: "ph_lang=xx", language: "es" }))).toBe("/es");
    expect((await go("/", { cookie: "ph_lang=xx" })).status).toBe(200);
  });

  it("keeps the query string", async () => {
    expect(sentTo(await go("/?utm_source=letter&utm_medium=mail", { cookie: "ph_lang=es" }))).toBe("/es?utm_source=letter&utm_medium=mail");
    expect(sentTo(await go("/?x=1", { language: "zh-CN" }))).toBe("/zh?x=1");
  });

  it("the redirect is never cached and says what it depends on", async () => {
    const res = await go("/", { cookie: "ph_lang=zh" });
    expect(res.status).toBe(302);
    expect(res.headers.get("Vary")).toBe("Accept-Language, Cookie");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("never redirects any other page, even with a zh cookie or a Chinese browser", async () => {
    for (const cookie of ["ph_lang=zh", "ph_lang=es", undefined]) {
      for (const path of ENGLISH_ONLY) {
        const res = await go(path, { cookie, language: "zh-CN,zh;q=0.9" });
        expect(res.status === 302, `${path} ${cookie}`).toBe(false);
      }
    }
    expect((await go("/vendors", { cookie: "ph_lang=zh" })).status).toBe(200);
    expect((await go("/owners", { language: "es" })).status).toBe(200);
    expect((await go("/vendors?job=demo&k=abc", { cookie: "ph_lang=zh" })).status).toBe(200);
  });

  it("never redirects the API, files, a language's own pages, or a request that isn't asking for the home page", async () => {
    const cookie = "ph_lang=zh";
    for (const path of ["/api/jobs", "/favicon.svg", "/fonts/public-sans-latin-wght-normal.woff2", "/og/prospect-horizon.png", "/zh", "/es", "/no-such-page"]) {
      const res = await go(path, { cookie, language: "zh-CN" });
      expect(res.status === 302, path).toBe(false);
    }
    // Not a page request: no text/html in Accept, a post, or a HEAD.
    expect((await go("/", { cookie, accept: "*/*" })).status).toBe(200);
    expect((await go("/", { cookie, accept: "application/json" })).status).toBe(200);
    expect((await go("/", { cookie, accept: null })).status).toBe(200);
    expect((await call("/", { method: "POST", headers: HTML, cookie, body: {} })).status).not.toBe(302);
    expect((await call("/", { method: "HEAD", headers: HTML, cookie })).status).toBe(200);
  });

  it("keeps the private pages out of search as before", async () => {
    for (const path of ["/vendors", "/owners", "/tenants", "/account/action"]) {
      expect((await call(path)).headers.get("X-Robots-Tag"), path).toBe("noindex, nofollow");
    }
    expect((await call("/zh")).headers.get("X-Robots-Tag")).toBeNull();
  });
});

describe("the contact form's language", () => {
  const lead = {
    first_name: "Pat", last_name: "Example", street: "1 Made Up St", unit: "", city: "Mableton", state: "GA", zip: "30126",
    email: "pat@example.com", phone: "(404) 555-0123", units: "2", notes: "", elapsed_ms: 5000,
  };
  async function sent(locale) {
    const messages = [];
    const res = await call("/api/contact", {
      method: "POST",
      body: locale === undefined ? lead : { ...lead, locale },
      envOverride: { LEAD_TO: "hansen@example.com", LEAD_EMAIL: { send: async (message) => { messages.push(message); } } },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const raw = typeof messages[0].raw === "string" ? messages[0].raw : await new Response(messages[0].raw).text();
    const b64 = raw.split("\r\n\r\n")[1].replace(/\s+/g, "");
    return new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
  }

  it("adds a Language line to the lead email", async () => {
    expect(await sent("zh")).toContain("Phone: (404) 555-0123\nLanguage: Chinese\n");
    expect(await sent("es")).toContain("Language: Spanish");
    expect(await sent("en")).toContain("Language: English");
    expect(await sent(undefined)).toContain("Language: English");
    expect(await sent("constructor")).toContain("Language: English");
  });

  it("saves the lead as before, without the language", async () => {
    await call("/api/contact", { method: "POST", body: { ...lead, locale: "zh" } });
    const row = await env.DB.prepare("SELECT * FROM leads ORDER BY id DESC LIMIT 1").first();
    expect(row.first_name).toBe("Pat");
    expect(Object.keys(row)).not.toContain("locale");
  });
});

describe("the translation report", () => {
  for (const [language, messages] of [["zh", zh], ["es", es]]) {
    it(`${language} has every key English has, and says what is still English`, () => {
      const result = untranslated(en, messages, KEEP_ENGLISH);
      expect(result.missing).toEqual([]);
      console.log(report(language, result, Object.keys(flatten(en)).length));
      if (STRICT) expect(result.same).toEqual([]);
    });
  }

  it("does not count kept names, numbers, addresses or punctuation as untranslated", () => {
    const keep = ["Prospect Horizon Properties", "Stripe"];
    const result = untranslated(
      { a: "Prospect Horizon Properties", b: "Stripe, Zelle", c: "https://example.com/x", d: "2026 — 12", e: "Sign in" },
      { a: "Prospect Horizon Properties", b: "Stripe, Zelle", c: "https://example.com/x", d: "2026 — 12", e: "Sign in" },
      [...keep, "Zelle"],
    );
    expect(result.same).toEqual([{ path: "e", value: "Sign in" }]);
  });
});

describe("the home page sections are fully translated", () => {
  const SECTIONS = { aboutMessages, contactMessages, heroMessages, howMessages, pricingMessages, problemsMessages, resultsMessages, tenantsMessages };
  for (const [name, group] of Object.entries(SECTIONS)) {
    for (const language of ["zh", "es"]) {
      it(`${name}: ${language} has every key and nothing left in English`, () => {
        const result = untranslated(group.en, group[language], KEEP_ENGLISH);
        expect(result.missing).toEqual([]);
        expect(result.same).toEqual([]);
      });
    }
  }
});
