// Link previews on the public pages, and the page-not-found page. Checks the built HTML the Worker serves.
import { SELF } from "cloudflare:test";
import { describe, it, expect } from "vitest";

const SITE = "https://prospecthorizon.properties";
const IMAGE = `${SITE}/og/prospect-horizon.png`;
const HEADLINE = "No monthly fee. No markups. We get paid only when we save you money.";

const PUBLIC = ["/", "/vendors", "/vendors/sign-in", "/owners", "/tenants"];
const PRIVATE = ["/vendors/account", "/tenants/invite", "/reference"];

const tag = (html, attr, name) => {
  const m = html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`));
  return m ? m[1].replace(/&#x27;/g, "'").replace(/&amp;/g, "&") : null;
};
const title = (html) => html.match(/<title>([^<]*)<\/title>/)?.[1].replace(/&#x27;/g, "'").replace(/&amp;/g, "&");

describe("link previews", () => {
  for (const path of PUBLIC) {
    it(`${path} has a full preview`, async () => {
      const res = await SELF.fetch(`${SITE}${path}`);
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(tag(html, "property", "og:title")).toBe(title(html));
      expect(tag(html, "property", "og:description")).toBe(HEADLINE);
      expect(tag(html, "property", "og:image")).toBe(IMAGE);
      expect(tag(html, "property", "og:url")).toBe(path === "/" ? `${SITE}/` : `${SITE}${path}`);
      expect(tag(html, "property", "og:type")).toBe("website");
      expect(tag(html, "name", "twitter:card")).toBe("summary_large_image");
      expect(tag(html, "name", "twitter:image")).toBe(IMAGE);
      // Search still has a description of its own, exactly once.
      expect(html.match(/<meta name="description"/g)?.length).toBe(1);
    });
  }

  // The translated home pages: their own words, their own picture (the headline in that language) and their own
  // canonical address.
  for (const [path, headline] of [
    ["/zh", "不收月费，不加价。帮您省了钱，我们才赚钱。"],
    ["/es", "Sin cuota mensual. Sin recargos. Solo cobramos cuando te ahorramos dinero."],
  ]) {
    it(`${path} has a preview in its own language`, async () => {
      const res = await SELF.fetch(`${SITE}${path}`);
      expect(res.status).toBe(200);
      const html = await res.text();
      const image = `${SITE}/og/prospect-horizon-${path.slice(1)}.png`;
      expect(tag(html, "property", "og:title")).toBe(title(html));
      expect(tag(html, "property", "og:description")).toBe(headline);
      expect(tag(html, "property", "og:image")).toBe(image);
      expect(tag(html, "name", "twitter:image")).toBe(image);
      expect(tag(html, "property", "og:url")).toBe(`${SITE}${path}`);
      expect(html).toContain(`<link rel="canonical" href="${SITE}${path}"/>`);
      expect(html.match(/<meta name="description"/g)?.length).toBe(1);
      const picture = await SELF.fetch(image);
      expect(picture.status).toBe(200);
      expect(picture.headers.get("Content-Type")).toBe("image/png");
    });
  }

  it("the share image is served", async () => {
    const res = await SELF.fetch(IMAGE);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/png");
  });

  it("private pages get no preview", async () => {
    for (const path of [...PRIVATE, "/vendors/continue", "/visits/confirm", "/account/action"]) {
      const res = await SELF.fetch(`${SITE}${path}`);
      if (res.status !== 200) continue;
      const html = await res.text();
      expect(html, path).not.toContain("og:image");
      expect(html, path).not.toContain("twitter:card");
    }
  });
});

describe("page not found", () => {
  for (const path of ["/no-such-page", "/vendors/nothing-here", "/404"]) {
    it(`${path} answers 404 with the page`, async () => {
      const res = await SELF.fetch(`${SITE}${path}`);
      expect(res.status).toBe(404);
      expect(res.headers.get("Content-Type")).toContain("text/html");
      const html = await res.text();
      expect(html).toContain("We can&#x27;t find that page");
      expect(html).toContain('<a href="/">Go to the home page</a>');
      expect(html).not.toContain("posthog");
      expect(html).not.toContain("og:image");
    });
  }

  it("an unknown /api address stays JSON", async () => {
    const res = await SELF.fetch(`${SITE}/api/no-such-thing`);
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toContain("application/json");
    expect(await res.json()).toEqual({ ok: false, error: "Not found." });
  });

  it("the design reference stays hidden on the real site", async () => {
    const res = await SELF.fetch(`${SITE}/reference`);
    expect(res.status).toBe(404);
  });
});
