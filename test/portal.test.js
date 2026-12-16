// Tenant portal, milestone 1: sign-in, sessions, password links, and the security and privacy checks (test plan
// sections A, F and G3). Made-up people and addresses only.
import { env } from "cloudflare:test";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  SITE, PROJECT, OWNER_EMAIL, idToken, testKeys, fakeOutside, firebaseUser, call, resetPortal, signInOwner,
  saveProof, sha256hex,
} from "./helpers.js";

const ACCOUNTS_FROM = "Prospect Horizon Properties <accounts@prospecthorizon.properties>";
const now = () => Math.floor(Date.now() / 1000);
// "Not signed in" is a normal answer (200 with ok: false), so a signed-out visit logs no error in the browser.
const signedOut = async (res) => {
  const body = await res.json();
  return res.status === 200 && body.ok === false && body.error === "signed_out" && !("email" in body);
};
const session = (token, as = "owner", proof) =>
  call("/api/portal/session", { method: "POST", body: { idToken: token, as, ...(proof ? { proof } : {}) } });

let outside;
beforeEach(async () => {
  await resetPortal();
  outside = fakeOutside({ users: { "uid-owner": firebaseUser("uid-owner") } });
});
afterEach(() => vi.restoreAllMocks());

describe("A. Sign-in and sessions", () => {
  it("A1. a valid pass for the seeded owner starts a 30-day session; only its hash is stored", async () => {
    const res = await session(await idToken());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, home: "/owners" });
    const cookie = res.headers.get("Set-Cookie");
    expect(cookie).toMatch(/^ph_portal=[A-Za-z0-9_-]{43}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000$/);
    const value = cookie.split(";")[0].split("=")[1];
    const rows = (await env.DB.prepare("SELECT token_hash, expires_at FROM portal_sessions").all()).results;
    expect(rows).toHaveLength(1);
    expect(rows[0].token_hash).toBe(await sha256hex(value));
    expect(JSON.stringify(rows)).not.toContain(value);
    const days = (Date.parse(rows[0].expires_at) - Date.now()) / 86400000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThanOrEqual(30);

    const me = await call("/api/portal/me", { cookie: cookie.split(";")[0] });
    expect(await me.json()).toEqual({ ok: true, email: OWNER_EMAIL, first_name: "Pat", owner: true, tenant: false });
  });

  const bad = [
    ["a bad signature", () => idToken({}, { key: keys.strangerKey })],
    ["an unknown key ID", () => idToken({}, { kid: "not-published" })],
    ["an expired pass", () => idToken({ exp: now() - 1 })],
    ["a pass issued in the future", () => idToken({ iat: now() + 600 })],
    ["a sign-in time in the future", () => idToken({ auth_time: now() + 600 })],
    ["another Firebase project as audience", () => idToken({ aud: "someone-else" })],
    ["another project as issuer", () => idToken({ iss: "https://securetoken.google.com/someone-else" })],
    ["no user ID", () => idToken({ sub: "" })],
    ["an unsigned pass (alg none)", () => idToken({}, { header: { alg: "none" } })],
    ["text that isn't a pass", async () => "not.a.pass"],
    ["a pass from an anonymous sign-in", () => idToken({ firebase: { sign_in_provider: "anonymous" } })],
  ];
  let keys;
  for (const [name, make] of bad) {
    it(`A2–A4. refuses ${name} with 401`, async () => {
      keys = await testKeys();
      const res = await session(await make());
      expect(res.status).toBe(401);
      expect((await res.json()).error).toBe("signed_out");
      expect((await env.DB.prepare("SELECT count(*) AS n FROM portal_sessions").first()).n).toBe(0);
    });
  }

  it("asks to sign in again when the sign-in was more than 5 minutes ago", async () => {
    const res = await session(await idToken({ auth_time: now() - 301 }));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe("stale");
  });

  it("A5. a valid user who isn't an owner or tenant gets no access, and no account is made", async () => {
    outside.users["uid-stranger"] = firebaseUser("uid-stranger", "stranger@example.com");
    const token = await idToken({ sub: "uid-stranger", email: "stranger@example.com" });
    const asOwner = await session(token, "owner");
    expect(asOwner.status).toBe(403);
    expect((await asOwner.json()).message).toMatch(/isn't set up as an owner account/);
    const asTenant = await session(token, "tenant");
    expect(asTenant.status).toBe(403);
    expect((await asTenant.json()).message).toMatch(/Your landlord sends you an invite/);
    expect((await env.DB.prepare("SELECT count(*) AS n FROM accounts").first()).n).toBe(0);
  });

  it("A5b. a second Firebase user with the owner's email links to the same owner, not a new one", async () => {
    await signInOwner();
    outside.users["uid-owner-2"] = firebaseUser("uid-owner-2");
    const res = await session(await idToken({ sub: "uid-owner-2" }));
    expect(res.status).toBe(200);
    const rows = (await env.DB.prepare("SELECT firebase_uid, owner_id FROM accounts ORDER BY id").all()).results;
    expect(rows.map((r) => r.firebase_uid)).toEqual(["uid-owner", "uid-owner-2"]);
    expect(rows[0].owner_id).toBe(rows[1].owner_id);
    expect((await env.DB.prepare("SELECT count(*) AS n FROM owners").first()).n).toBe(1);
  });

  it("A5b. the owner's email matches whatever its capitals", async () => {
    const res = await session(await idToken({ email: "Owner@Example.com" }));
    expect(res.status).toBe(200);
  });

  describe("A6. a password user's email must be shown to be theirs before it links to an owner", () => {
    const password = { email_verified: false, firebase: { sign_in_provider: "password" } };

    it("without a password link, the answer is 'verify' and nothing is linked", async () => {
      const res = await session(await idToken(password));
      expect(res.status).toBe(403);
      expect((await res.json()).error).toBe("verify");
      expect((await env.DB.prepare("SELECT count(*) AS n FROM accounts").first()).n).toBe(0);
    });

    it("with the code from the emailed link, it links, uses the link up, and marks the email checked", async () => {
      const proof = await saveProof();
      const res = await session(await idToken(password), "owner", proof);
      expect(res.status).toBe(200);
      expect(outside.updates).toEqual([{ localId: "uid-owner", emailVerified: true }]);
      const link = await env.DB.prepare("SELECT used_at FROM portal_links").first();
      expect(link.used_at).toBeTruthy();
      // The same code can't link a second Firebase user.
      outside.users["uid-other"] = firebaseUser("uid-other");
      const again = await session(await idToken({ ...password, sub: "uid-other" }), "owner", proof);
      expect(again.status).toBe(403);
    });

    it("a code made for another email, or an expired one, doesn't count", async () => {
      const other = await saveProof("someone@example.com");
      expect((await session(await idToken(password), "owner", other)).status).toBe(403);
      const old = await saveProof(OWNER_EMAIL, -1);
      expect((await session(await idToken(password), "owner", old)).status).toBe(403);
    });

    it("once linked, a later password sign-in needs no link", async () => {
      await session(await idToken(password), "owner", await saveProof());
      const res = await session(await idToken(password));
      expect(res.status).toBe(200);
    });
  });

  it("refuses a user turned off in Firebase, or a pass from before a password change", async () => {
    outside.users["uid-owner"] = firebaseUser("uid-owner", OWNER_EMAIL, { disabled: true });
    expect((await session(await idToken())).status).toBe(401);
    outside.users["uid-owner"] = firebaseUser("uid-owner", OWNER_EMAIL, { validSince: String(now()) });
    expect((await session(await idToken({ iat: now() - 60 }))).status).toBe(401);
    delete outside.users["uid-owner"];
    expect((await session(await idToken())).status).toBe(401);
  });

  it("A7. sign-out deletes the session, and the old cookie stops working", async () => {
    const cookie = await signInOwner();
    const out = await call("/api/portal/sign-out", { method: "POST", cookie });
    expect(out.headers.get("Set-Cookie")).toBe("ph_portal=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
    expect((await env.DB.prepare("SELECT count(*) AS n FROM portal_sessions").first()).n).toBe(0);
    expect(await signedOut(await call("/api/portal/me", { cookie }))).toBe(true);
  });

  it("A8. a session past its 30 days is refused", async () => {
    const cookie = await signInOwner();
    await env.DB.prepare("UPDATE portal_sessions SET expires_at = ?").bind(new Date(Date.now() - 1000).toISOString()).run();
    expect(await signedOut(await call("/api/portal/me", { cookie }))).toBe(true);
  });

  it("A9. posts from another site are refused", async () => {
    const origin = "https://evil.example";
    const token = await idToken();
    expect((await call("/api/portal/session", { method: "POST", origin, body: { idToken: token, as: "owner" } })).status).toBe(403);
    expect((await call("/api/portal/sign-out", { method: "POST", origin })).status).toBe(403);
    expect((await call("/api/portal/password-link", { method: "POST", origin, body: { email: OWNER_EMAIL } })).status).toBe(403);
    expect((await env.DB.prepare("SELECT count(*) AS n FROM portal_sessions").first()).n).toBe(0);
  });

  it("refuses the wrong method and a missing pass", async () => {
    expect((await call("/api/portal/session")).status).toBe(405);
    expect((await call("/api/portal/me", { method: "POST" })).status).toBe(405);
    expect((await call("/api/portal/session", { method: "POST", body: { as: "owner" } })).status).toBe(400);
    expect((await call("/api/portal/session", { method: "POST", body: { idToken: await idToken(), as: "landlord" } })).status).toBe(400);
  });

  it("F6. an account gets at most 20 new sessions an hour", async () => {
    await signInOwner();
    const account = await env.DB.prepare("SELECT id FROM accounts").first();
    for (let i = 0; i < 19; i++) {
      await env.DB.prepare("INSERT INTO portal_sessions (account_id, token_hash, expires_at) VALUES (?, ?, '2099-01-01T00:00:00Z')")
        .bind(account.id, `hash-${i}`).run();
    }
    const res = await session(await idToken());
    expect(res.status).toBe(429);
  });
});

describe("F. Security and privacy", () => {
  it("F3. who-am-I answers signed-out (200, so no console error) without a session or with a made-up cookie", async () => {
    expect(await signedOut(await call("/api/portal/me"))).toBe(true);
    expect(await signedOut(await call("/api/portal/me", { cookie: `ph_portal=${"A".repeat(43)}` }))).toBe(true);
  });

  it("F4. the portal pages and addresses tell search engines not to list them", async () => {
    for (const path of ["/owners", "/tenants", "/account/action", "/api/portal/me", "/__/auth/handler"]) {
      const res = await call(path);
      expect(res.headers.get("X-Robots-Tag"), path).toBe("noindex, nofollow");
    }
  });

  it("F7. without the admin key, sign-in and password links answer 503, and the site keeps working", async () => {
    const envOverride = { FIREBASE_SA_KEY: "" };
    const res = await call("/api/portal/session", { method: "POST", envOverride, body: { idToken: await idToken(), as: "owner" } });
    expect(res.status).toBe(503);
    expect((await res.json()).message).toMatch(/isn't available right now/);
    const link = await call("/api/portal/password-link", {
      method: "POST", envOverride, body: { email: OWNER_EMAIL, elapsed_ms: 5000 },
    });
    expect(link.status).toBe(503);
    expect((await call("/", { envOverride })).status).toBe(200);
    expect((await call("/owners", { envOverride })).status).toBe(200);
  });

  it("F8. the logs never hold a pass or an email address", async () => {
    const lines = [];
    for (const level of ["log", "info", "warn", "error"]) {
      vi.spyOn(console, level).mockImplementation((...args) => lines.push(args.map(String).join(" ")));
    }
    const token = await idToken({ exp: now() - 1 });
    await session(token);
    await call("/api/portal/password-link", { method: "POST", body: { email: OWNER_EMAIL, elapsed_ms: 5000 } });
    outside.users = {}; // Firebase now fails the lookup with no user: an error path
    await session(await idToken());
    const all = lines.join("\n");
    expect(all).not.toContain(token.split(".")[1]);
    expect(all.toLowerCase()).not.toContain(OWNER_EMAIL);
    expect(all).not.toContain("CODE123");
  });
});

describe("G3. Password links, from accounts@", () => {
  const ask = (email = OWNER_EMAIL, extra = {}) =>
    call("/api/portal/password-link", { method: "POST", body: { email, as: "owner", elapsed_ms: 5000, ...extra } });

  it("emails a known owner a one-time link to our own page, from accounts@, signed by the business", async () => {
    const res = await ask("Owner@Example.com");
    expect(await res.json()).toEqual({ ok: true });
    expect(outside.emails).toHaveLength(1);
    const email = outside.emails[0];
    expect(email.from).toBe(ACCOUNTS_FROM);
    expect(email.to).toEqual([OWNER_EMAIL]);
    expect(email.subject).toBe("Set your Prospect Horizon Properties password");
    expect(email.text).toMatch(/^Hi Pat,\n/);
    expect(email.text).toMatch(/\n\nProspect Horizon Properties\nText \(470\) 470-4669$/);
    expect(email.text).not.toMatch(/hansen@|firebaseapp\.com/i);
    const link = email.text.match(/https:\/\/\S+/)[0];
    const url = new URL(link);
    expect(url.origin + url.pathname).toBe(`${SITE}/account/action`);
    expect(url.searchParams.get("mode")).toBe("resetPassword");
    expect(url.searchParams.get("oobCode")).toBe("CODE123");
    expect(url.searchParams.get("to")).toBe("owners");
    const row = await env.DB.prepare("SELECT token_hash, purpose FROM portal_links").first();
    expect(row).toEqual({ token_hash: await sha256hex(url.searchParams.get("p")), purpose: "password" });
  });

  it("makes the Firebase user first when a seeded owner has never signed in", async () => {
    outside.users = {};
    await ask();
    expect(outside.created).toEqual([{ email: OWNER_EMAIL, emailVerified: false }]);
    expect(outside.emails).toHaveLength(1);
  });

  it("the link's code then links a password account to the owner", async () => {
    await ask();
    const p = new URL(outside.emails[0].text.match(/https:\/\/\S+/)[0]).searchParams.get("p");
    const res = await session(await idToken({ email_verified: false, firebase: { sign_in_provider: "password" } }), "owner", p);
    expect(res.status).toBe(200);
  });

  it("answers the same for an unknown email, and sends nothing", async () => {
    const res = await ask("nobody@example.com");
    expect(await res.json()).toEqual({ ok: true });
    expect(outside.emails).toHaveLength(0);
    expect(outside.calls.filter((c) => c.url.includes("identitytoolkit"))).toHaveLength(0);
  });

  it("sends at most 3 links to one address an hour", async () => {
    for (let i = 0; i < 4; i++) await ask();
    expect(outside.emails).toHaveLength(3);
  });

  it("refuses a malformed email, and quietly drops bots", async () => {
    const res = await ask("not-an-email");
    expect(res.status).toBe(400);
    expect((await res.json()).fields).toEqual(["email"]);
    await ask(OWNER_EMAIL, { company_website: "spam.example" });
    await ask(OWNER_EMAIL, { elapsed_ms: 500 });
    expect(outside.emails).toHaveLength(0);
  });
});

describe("Pages and Google's sign-in pass-through", () => {
  it("serves our own sign-in pages", async () => {
    const owners = await (await call("/owners")).text();
    expect(owners).toContain('data-portal="owner"');
    expect(owners).toContain("Sign in to your owner account");
    const tenants = await (await call("/tenants")).text();
    expect(tenants).toContain('data-portal="tenant"');
    const action = await (await call("/account/action?mode=resetPassword&oobCode=x")).text();
    expect(action).toContain('data-portal="action"');
  });

  it("serves the tenant invite page with no analytics, hidden from search engines (milestone 2)", async () => {
    const res = await call("/tenants/invite?t=abc");
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    const html = await res.text();
    expect(html).toContain('data-portal="invite"');
    expect(html).not.toContain("posthog");
    expect((await call("/tenants/invite", { method: "POST", body: {} })).status).toBe(405);
  });

  it("every box's description links point at elements on its page (the 2026-12-15 Save password bug)", async () => {
    for (const path of ["/owners", "/tenants", "/tenants/invite", "/account/action"]) {
      const html = await (await call(path)).text();
      const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
      for (const [, list] of html.matchAll(/aria-describedby="([^"]+)"/g)) {
        const parts = list.split(/\s+/);
        // Since the React rebuild, errors come from page state, not from looking up an ID ending in -err.
        // React Aria's own IDs (react-aria-…) are linked up in the browser once the page loads.
        for (const id of parts.filter((id) => !id.startsWith("react-aria-"))) expect(ids.has(id), `${path}: ${id} exists`).toBe(true);
      }
    }
  });

  it("the pages' Firebase project is the one the Worker checks passes against", async () => {
    // The pages are React now: Firebase's web settings sit in one of the script files each page loads.
    const projectId = new RegExp(`projectId:\\s*["'\`]${env.FIREBASE_PROJECT_ID}["'\`]`);
    for (const page of ["/owners", "/tenants", "/tenants/invite", "/account/action"]) {
      const html = await (await call(page)).text();
      const files = [...new Set(html.match(/\/assets\/[\w.-]+\.js/g) || [])];
      const scripts = await Promise.all(files.map(async (file) => (await call(file)).text()));
      expect(scripts.some((script) => projectId.test(script)), page).toBe(true);
    }
    expect(env.FIREBASE_PROJECT_ID).toBe(PROJECT);
  });

  it("passes /__/auth/ through to Firebase's sign-in handler, without our cookies", async () => {
    const res = await call("/__/auth/handler?apiKey=k", { cookie: "ph_portal=secret; ph_vendor=secret" });
    expect(res.status).toBe(200);
    const sent = outside.calls.find((c) => c.url.includes("firebaseapp.com"));
    expect(sent.url).toBe(`https://${PROJECT}.firebaseapp.com/__/auth/handler?apiKey=k`);
    expect(new Headers(sent.init.headers).get("cookie")).toBeNull();
    expect((await call("/__/auth/handler", { method: "POST", body: {} })).status).toBe(405);
  });

  it("the home page links Owner sign-in and Tenant sign-in to the portal, with no account bar, and the old log-in box is gone", async () => {
    const home = await (await call("/")).text();
    expect(home).toMatch(/<a [^>]*href="\/owners"[^>]*>Owner sign-in<\/a>/);
    expect(home).toMatch(/<a [^>]*href="\/tenants"[^>]*>Tenant sign-in<\/a>/);
    expect(home).not.toContain("top-bar");
    expect(home).not.toContain("top-link");
    expect(home).not.toContain("Tenant login");
    expect(home).not.toContain("Owner login");
    expect(home).not.toContain("login-dialog");
    expect(home).not.toContain("data-login");
  });
});

describe("Vendor sign-in links move to accounts@", () => {
  it("sends the vendor's sign-in link from accounts@, signed by the business", async () => {
    await env.DB.prepare("DELETE FROM vendor_links").run();
    await env.DB.prepare("DELETE FROM vendors").run();
    await env.DB.prepare("INSERT INTO vendors (email, business_name, contact_name, phone) VALUES ('vendor@example.com', 'Test Roofing', 'Sam Test', '(404) 555-0123')").run();
    const res = await call("/api/vendor/sign-in", { method: "POST", body: { email: "vendor@example.com", elapsed_ms: 5000 } });
    expect(res.status).toBe(200);
    expect(outside.emails).toHaveLength(1);
    expect(outside.emails[0].from).toBe(ACCOUNTS_FROM);
    expect(outside.emails[0].text).toMatch(/^Hi Sam,/);
    expect(outside.emails[0].text).toMatch(/\n\nProspect Horizon Properties\nText \(470\) 470-4669$/);
  });
});
