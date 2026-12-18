// The two pages the Worker used to write itself, /vendors/continue and /visits/confirm, now come from the React
// build. The Worker checks the link, then serves the built page with its data in a JSON block. These tests check
// the status codes, the headers and the data each page gets. Made-up data only.
import { SELF, env } from "cloudflare:test";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { fakeOutside } from "./helpers.js";

const SITE = "https://prospecthorizon.properties";
const CONFIRM_TOKEN = "testConfirmToken_0123456789abcdefXYZ";

async function sha256hex(s) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// The JSON block the Worker puts into the page.
function pageData(html) {
  const m = html.match(/<script type="application\/json" id="page-data">([^<]*)<\/script>/);
  expect(m, "page-data block").not.toBeNull();
  return JSON.parse(m[1]);
}

function expectPrivatePage(res, html) {
  expect(res.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
  expect(res.headers.get("Cache-Control")).toBe("no-store");
  expect(res.headers.get("Referrer-Policy")).toBe("origin");
  expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  expect(html).toContain('<meta name="robots" content="noindex, nofollow"/>');
  // No analytics on these pages, so nothing they show can reach PostHog.
  expect(html).not.toContain("posthog");
}

// The tables these tests write to start empty for each test.
const TABLES = ["visits", "visit_links", "vendor_slots", "job_windows", "vendor_responses", "vendor_sessions", "vendor_links", "vendors", "jobs"];
beforeEach(async () => {
  await env.DB.batch(TABLES.map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
});

// A job, a vendor's answer with three times (one inside the tenants' window), and a confirm link for it.
async function seedConfirm({ business = "Acme Roofing", token = CONFIRM_TOKEN, expires = "2099-01-01T00:00:00Z" } = {}) {
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO jobs (id, slug, title, trade, street, city, state, zip, invite_key, timezone)
       VALUES (1, 'test-roof', 'Roof leak diagnosis and repair', 'Roof repair', '1 Made Up St', 'Mableton', 'GA', '30126',
       'testkey', 'America/New_York')`
    ),
    env.DB.prepare("INSERT INTO job_windows (job_id, start_utc, end_utc) VALUES (1, '2030-01-16T16:00:00Z', '2030-01-16T18:00:00Z')"),
    env.DB.prepare(
      `INSERT INTO vendor_responses (id, job_id, business_name, contact_name, phone, email)
       VALUES (1, 1, ?, 'Pat Example', '(404) 555-0123', 'pat@example.com')`
    ).bind(business),
    env.DB.prepare(
      `INSERT INTO vendor_slots (response_id, start_utc, end_utc) VALUES (1, '2030-01-16T12:00:00Z', '2030-01-16T14:00:00Z'),
       (1, '2030-01-16T16:00:00Z', '2030-01-16T18:00:00Z'), (1, '2030-01-17T20:00:00Z', '2030-01-17T22:00:00Z')`
    ),
    env.DB.prepare("INSERT INTO visit_links (response_id, token_hash, expires_at) VALUES (1, ?, ?)")
      .bind(await sha256hex(token), expires),
  ]);
}

describe("W1. /visits/confirm", () => {
  beforeEach(() => seedConfirm());

  it("answers 404 for a link that doesn't exist, with the private-page headers", async () => {
    const res = await SELF.fetch(`${SITE}/visits/confirm?t=${"A".repeat(43)}`);
    expect(res.status).toBe(404);
    const html = await res.text();
    expectPrivatePage(res, html);
    expect(html).toContain("<title>This link doesn't work · Prospect Horizon Properties</title>");
    expect(pageData(html)).toEqual({ title: "This link doesn't work", view: "invalid" });
  });

  it("answers 404 for a missing, malformed or expired link", async () => {
    expect((await SELF.fetch(`${SITE}/visits/confirm`)).status).toBe(404);
    expect((await SELF.fetch(`${SITE}/visits/confirm?t=short`)).status).toBe(404);
    const old = "oldConfirmToken_0123456789abcdefXYZ";
    await env.DB.prepare("INSERT INTO visit_links (response_id, token_hash, expires_at) VALUES (1, ?, '2020-01-01T00:00:00Z')")
      .bind(await sha256hex(old)).run();
    expect((await SELF.fetch(`${SITE}/visits/confirm?t=${old}`)).status).toBe(404);
  });

  it("shows the vendor's times for a valid link", async () => {
    const res = await SELF.fetch(`${SITE}/visits/confirm?t=${CONFIRM_TOKEN}`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expectPrivatePage(res, html);
    expect(html).toContain("<title>Confirm a visit · Prospect Horizon Properties</title>");
    const data = pageData(html);
    expect(data).toMatchObject({
      view: "pick",
      t: CONFIRM_TOKEN,
      business: "Acme Roofing",
      contact: "Pat Example",
      job: "Roof leak diagnosis and repair",
      city: "Mableton",
      state: "GA",
      zone: "Eastern Time",
      selected: "2030-01-16T12:00:00Z",
      confirmed: "",
      maxNote: 1000,
    });
    expect(data.options.map((o) => o.label)).toEqual([
      "Wed, Jan 16, 7–9 AM",
      "Wed, Jan 16, 11 AM–1 PM (the tenants' preferred time)",
      "Thu, Jan 17, 3–5 PM",
    ]);
    // The street address isn't on Hansen's page.
    expect(html).not.toContain("Made Up St");
  });

  it("keeps the vendor's details from breaking out of the data block", async () => {
    await env.DB.prepare("UPDATE vendor_responses SET business_name = ? WHERE id = 1")
      .bind("</script><script>alert(1)</script>").run();
    const html = await (await SELF.fetch(`${SITE}/visits/confirm?t=${CONFIRM_TOKEN}`)).text();
    expect(html).not.toContain("<script>alert(1)");
    expect(pageData(html).business).toBe("</script><script>alert(1)</script>");
  });

  afterEach(() => vi.restoreAllMocks());

  it("confirms a visit only when the button posts, and answers on the same page", async () => {
    // The tests have a (made-up) Resend key since the portal (vitest.config.js), so the vendor's email goes to
    // Resend; this answers for it.
    const outside = fakeOutside();
    expect(await env.DB.prepare("SELECT count(*) AS n FROM visits").first("n")).toBe(0);
    const form = new FormData();
    form.set("t", CONFIRM_TOKEN);
    form.set("start", "2030-01-16T16:00:00Z");
    form.set("comment", "Gate code is with the tenant.");
    const res = await SELF.fetch(`${SITE}/api/visits/confirm`, { method: "POST", headers: { Origin: SITE }, body: form });
    expect(res.status).toBe(200);
    const html = await res.text();
    expectPrivatePage(res, html);
    expect(pageData(html)).toEqual({
      title: "Visit confirmed",
      view: "done",
      business: "Acme Roofing",
      when: "Wed, Jan 16, 11 AM–1 PM",
      zone: "Eastern Time",
      contact: "Pat Example",
      note: true,
    });
    expect(html).toContain('history.replaceState(null, "", "/visits/confirm")');
    expect(await env.DB.prepare("SELECT start_utc FROM visits WHERE response_id = 1").first("start_utc"))
      .toBe("2030-01-16T16:00:00Z");
    // One email, to the vendor, from Hansen, with the time, the note and the address.
    expect(outside.emails).toHaveLength(1);
    expect(outside.emails[0]).toMatchObject({
      from: "Hansen at Prospect Horizon Properties <hansen@prospecthorizon.properties>",
      to: ["pat@example.com"],
      subject: "Visit confirmed: Roof leak diagnosis and repair, Wed, Jan 16, 11 AM–1 PM",
    });
    expect(outside.emails[0].text).toContain("Gate code is with the tenant.");
    expect(outside.emails[0].text).toContain("Where: 1 Made Up St, Mableton, GA 30126");

    // The page now shows the confirmed time.
    const again = pageData(await (await SELF.fetch(`${SITE}/visits/confirm?t=${CONFIRM_TOKEN}`)).text());
    expect(again).toMatchObject({ selected: "2030-01-16T16:00:00Z", confirmed: "Wed, Jan 16, 11 AM–1 PM" });
  });

  it("refuses a post from another site, a bad link and a time that isn't the vendor's", async () => {
    const post = (fields, origin = SITE) => {
      const form = new FormData();
      for (const [k, v] of Object.entries(fields)) form.set(k, v);
      return SELF.fetch(`${SITE}/api/visits/confirm`, { method: "POST", headers: { Origin: origin }, body: form });
    };
    const wrong = await post({ t: CONFIRM_TOKEN, start: "2030-01-16T12:00:00Z" }, "https://evil.example");
    expect(wrong.status).toBe(403);
    expect(pageData(await wrong.text()).view).toBe("wrong-site");
    const bad = await post({ t: "B".repeat(43), start: "2030-01-16T12:00:00Z" });
    expect(bad.status).toBe(404);
    expect(pageData(await bad.text()).view).toBe("invalid");
    const pick = await post({ t: CONFIRM_TOKEN, start: "2030-01-18T12:00:00Z" });
    expect(pick.status).toBe(400);
    expect(pageData(await pick.text())).toEqual({ title: "Choose a time", view: "pick-time", t: CONFIRM_TOKEN });
    expect(await env.DB.prepare("SELECT count(*) AS n FROM visits").first("n")).toBe(0);
  });
});

describe("W2. /vendors/continue", () => {
  it("serves the Continue page with the link, the private-page headers and no analytics", async () => {
    const t = "C".repeat(43);
    const res = await SELF.fetch(`${SITE}/vendors/continue?t=${t}`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expectPrivatePage(res, html);
    expect(html).toContain("<title>Continue to your vendor page · Prospect Horizon Properties</title>");
    expect(pageData(html)).toEqual({ title: "Continue to your vendor page", view: "continue", t, days: 30 });
  });

  it("answers 400 for an incomplete link", async () => {
    const res = await SELF.fetch(`${SITE}/vendors/continue?t=abc`);
    expect(res.status).toBe(400);
    const html = await res.text();
    expectPrivatePage(res, html);
    expect(pageData(html).view).toBe("incomplete");
  });

  it("doesn't use the link up until the button posts it", async () => {
    const t = "testSignInToken_0123456789abcdefXYZ";
    await env.DB.batch([
      env.DB.prepare("INSERT INTO vendors (id, email, business_name, contact_name, phone) VALUES (1, 'pat@example.com', 'Acme', 'Pat', '(404) 555-0123')"),
      env.DB.prepare("INSERT INTO vendor_links (vendor_id, token_hash, expires_at) VALUES (1, ?, '2099-01-01T00:00:00Z')")
        .bind(await sha256hex(t)),
    ]);
    await SELF.fetch(`${SITE}/vendors/continue?t=${t}`);
    expect(await env.DB.prepare("SELECT used_at FROM vendor_links").first("used_at")).toBeNull();

    const form = new FormData();
    form.set("t", t);
    const post = () => SELF.fetch(`${SITE}/api/vendor/session`, { method: "POST", headers: { Origin: SITE }, body: form, redirect: "manual" });
    const res = await post();
    expect(res.status).toBe(303);
    expect(res.headers.get("Location")).toBe("/vendors/account?signed_in=1");

    // Used once: the second press shows the "expired" answer on the Continue page.
    const second = await post();
    expect(second.status).toBe(400);
    const html = await second.text();
    expectPrivatePage(second, html);
    expect(pageData(html).view).toBe("expired");
    expect(html).toContain('history.replaceState(null, "", "/vendors/continue")');
  });
});

describe("W3. Old page addresses", () => {
  const moved = [
    ["/vendor-sign-in", "/vendors/sign-in"],
    ["/vendor-sign-in.html", "/vendors/sign-in"],
    ["/vendor-account", "/vendors/account"],
    ["/vendor-account.html", "/vendors/account"],
    ["/owners.html", "/owners"],
    ["/tenants.html", "/tenants"],
    ["/account-action.html", "/account/action"],
  ];
  for (const [from, to] of moved) {
    it(`sends ${from} to ${to} for good (301), keeping the query string`, async () => {
      const res = await SELF.fetch(`${SITE}${from}?utm_source=letter&x=1`, { redirect: "manual" });
      expect(res.status).toBe(301);
      expect(res.headers.get("Location")).toBe(`${SITE}${to}?utm_source=letter&x=1`);
      const plain = await SELF.fetch(`${SITE}${from}`, { redirect: "manual" });
      expect(plain.headers.get("Location")).toBe(`${SITE}${to}`);
    });
  }

  it("leaves the new addresses alone", async () => {
    for (const path of ["/vendors/sign-in", "/vendors/account"]) {
      const res = await SELF.fetch(`${SITE}${path}`, { redirect: "manual" });
      expect(res.status).toBe(200);
    }
  });
});

describe("W4. Caching", () => {
  it("lets browsers keep the build's fingerprinted files in /assets/ for a year", async () => {
    const home = await (await SELF.fetch(`${SITE}/`)).text();
    const file = home.match(/\/assets\/[^"]+\.(?:js|css)/);
    expect(file, "an /assets/ file linked from the home page").not.toBeNull();
    const res = await SELF.fetch(`${SITE}${file[0]}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
  });

  it("doesn't mark a missing /assets/ file as kept for a year", async () => {
    const res = await SELF.fetch(`${SITE}/assets/not-a-file-0000.js`);
    expect(res.status).toBe(404);
    expect(res.headers.get("Cache-Control")).not.toBe("public, max-age=31536000, immutable");
  });

  it("leaves pages and other files as they were", async () => {
    for (const path of ["/", "/vendors", "/favicon.svg"]) {
      const res = await SELF.fetch(`${SITE}${path}`);
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).not.toContain("immutable");
    }
  });
});

describe("W2. /reference (the design reference page)", () => {
  it("answers 404 on production, however the address is spelled", async () => {
    expect(env.ENVIRONMENT).toBe("production");
    for (const path of ["/reference", "/reference/", "/reference.html", "/Reference", "/reference.data", "/reference?x=1"]) {
      const res = await SELF.fetch(`${SITE}${path}`);
      expect(res.status, path).toBe(404);
      expect(await res.text()).not.toContain("Design reference");
    }
  });
});

describe("W5. Font caching", () => {
  it("caches the self-hosted fonts for 30 days", async () => {
    const res = await SELF.fetch("https://prospecthorizon.properties/fonts/public-sans-latin-wght-normal.woff2");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=2592000");
  });
});
