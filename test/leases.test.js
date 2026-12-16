// Tenant portal, milestone 2: leases, properties and invites (test plan sections L, B, C and G1, plus the tenant
// side of A6 and F2). Made-up people, addresses and files only: this folder is public.
import { env } from "cloudflare:test";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { OWNER_EMAIL, idToken, fakeOutside, firebaseUser, call, resetPortal, signInOwner } from "./helpers.js";

const ACCOUNTS_FROM = "Prospect Horizon Properties <accounts@prospecthorizon.properties>";
const PDF = (extra = "") => new TextEncoder().encode(`%PDF-1.7\n% test lease ${extra}\n%%EOF\n`);
const TORONTO = { unit_label: "Main", street: "1 Test Street", city: "Toronto", region: "ON", postal_code: "m5v2t6", country: "CA" };
const ATLANTA = { unit_label: "", street: "2 Sample Road", city: "Atlanta", region: "GA", postal_code: "30303", country: "US" };

let outside;
let owner; // the seeded owner's cookie
beforeEach(async () => {
  await resetPortal();
  outside = fakeOutside({ users: { "uid-owner": firebaseUser("uid-owner") } });
  owner = await signInOwner();
});
afterEach(() => vi.restoreAllMocks());

const json = async (res) => ({ status: res.status, ...(await res.json()) });

function upload(cookie, { start = "2027-01-01", end = "2027-12-31", rent = "2450", file = PDF(), name = "Lease 2027.pdf", path = "/api/portal/leases" } = {}) {
  return call(path, {
    method: "PUT",
    cookie,
    raw: file,
    headers: { "Content-Length": String(file.byteLength), "X-Lease-Start": start, "X-Lease-End": end, "X-Lease-Rent": rent, "X-File-Name": encodeURIComponent(name) },
  });
}
const addProperty = (cookie, p) => call("/api/portal/properties", { method: "POST", cookie, body: p });
const patchLease = (cookie, id, body) => call(`/api/portal/leases/${id}`, { method: "PATCH", cookie, body });
const invite = (cookie, leaseId, t) => call(`/api/portal/leases/${leaseId}/tenants`, { method: "POST", cookie, body: t });
const overview = async (cookie) => (await call("/api/portal/owner", { cookie })).json();

// A lease with a property attached, ready for invites.
async function readyLease(cookie = owner, { property = TORONTO, start = "2027-01-01", end = "2027-12-31", rent = "2450" } = {}) {
  const lease = (await json(await upload(cookie, { start, end, rent }))).lease;
  const prop = (await json(await addProperty(cookie, property))).property;
  expect((await patchLease(cookie, lease.id, { property_id: prop.id })).status).toBe(200);
  return { leaseId: lease.id, propertyId: prop.id };
}

// The link's code from the latest invite email to this address.
const inviteCode = (to) => {
  const mail = [...outside.emails].reverse().find((e) => e.to[0] === to);
  return mail.text.match(/\/tenants\/invite\?t=([A-Za-z0-9_-]+)/)[1];
};

// A tenant signs up from the invite link with a password (or Google), and gets their session cookie.
async function acceptInvite(email, code, { uid = `uid-${email}`, google = false } = {}) {
  outside.users[uid] = firebaseUser(uid, email);
  const token = await idToken({
    sub: uid,
    email,
    email_verified: google,
    firebase: { sign_in_provider: google ? "google.com" : "password" },
  });
  return call("/api/portal/session", { method: "POST", body: { idToken: token, as: "tenant", invite: code } });
}
const cookieOf = (res) => res.headers.get("Set-Cookie").split(";")[0];

// A second owner, with their own sign-in.
async function secondOwner() {
  await env.DB.prepare("INSERT INTO owners (email, first_name) VALUES ('other-owner@example.com', 'Sam')").run();
  outside.users["uid-owner-b"] = firebaseUser("uid-owner-b", "other-owner@example.com");
  return signInOwner({ sub: "uid-owner-b", email: "other-owner@example.com" });
}

describe("L. Leases, the owner's first step", () => {
  it("L1. a PDF with dates and a total rent makes a draft lease, version 1, kept in private storage", async () => {
    const res = await json(await upload(owner, { name: "Unit lease (signed).pdf" }));
    expect(res.status).toBe(200);
    expect(res.lease).toMatchObject({ status: "draft", start_date: "2027-01-01", end_date: "2027-12-31", total_rent_cents: 245000 });
    const file = await env.DB.prepare("SELECT version, r2_key, file_name, size FROM lease_files").first();
    expect(file.version).toBe(1);
    expect(file.file_name).toBe("Unit-lease-signed.pdf");
    expect(file.size).toBe(PDF().byteLength);
    expect(file.r2_key).toMatch(/^leases\/\d+\/[A-Za-z0-9_-]{43}\.pdf$/);
    expect(await (await env.LEASES.get(file.r2_key)).text()).toContain("%PDF-1.7");
  });

  it("L1. a month-to-month lease has no end date", async () => {
    const res = await json(await upload(owner, { end: "" }));
    expect(res.lease.end_date).toBeNull();
  });

  const badFiles = [
    ["a program renamed .pdf", new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03]), 415],
    ["a PNG named .pdf", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 415],
    ["two files sent together", new TextEncoder().encode("--boundary\r\nContent-Disposition: form-data\r\n\r\n%PDF-1.7"), 415],
    ["an empty file", new Uint8Array(0), 400],
    ["a file over 20 MB", new Uint8Array(20 * 1024 * 1024 + 1).fill(0x25), 413],
  ];
  for (const [name, file, status] of badFiles) {
    it(`L2. refuses ${name}, and keeps nothing`, async () => {
      const before = (await env.LEASES.list()).objects.length;
      const res = await upload(owner, { file });
      expect(res.status).toBe(status);
      expect((await res.json()).fields).toEqual(["file"]);
      expect((await env.LEASES.list()).objects).toHaveLength(before);
      expect((await env.DB.prepare("SELECT count(*) AS n FROM leases").first()).n).toBe(0);
    });
  }

  const badDetails = [
    ["an end date before the start", { start: "2027-06-01", end: "2027-05-31" }, ["end_date"]],
    ["an end date equal to the start", { start: "2027-06-01", end: "2027-06-01" }, ["end_date"]],
    ["a missing start", { start: "" }, ["start_date"]],
    ["a date that doesn't exist", { start: "2027-02-30" }, ["start_date"]],
    ["a total rent of 0", { rent: "0" }, ["total_rent"]],
    ["a negative rent", { rent: "-100" }, ["total_rent"]],
    ["a rent that isn't a number", { rent: "two thousand" }, ["total_rent"]],
    ["a rent with three decimals", { rent: "100.001" }, ["total_rent"]],
  ];
  for (const [name, details, fields] of badDetails) {
    it(`L3. refuses ${name}, before storing the file`, async () => {
      const before = (await env.LEASES.list()).objects.length;
      const res = await upload(owner, details);
      expect(res.status).toBe(400);
      expect((await res.json()).fields).toEqual(fields);
      expect((await env.LEASES.list()).objects).toHaveLength(before);
    });
  }

  it("L3. reads amounts written like money", async () => {
    expect((await json(await upload(owner, { rent: "$2,450.5" }))).lease.total_rent_cents).toBe(245050);
  });

  it("L4. a draft can't take invites until a property is attached; attaching works with an owned property only", async () => {
    const lease = (await json(await upload(owner))).lease;
    const early = await invite(owner, lease.id, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1200" });
    expect(early.status).toBe(409);
    const other = await secondOwner();
    const theirs = (await json(await addProperty(other, ATLANTA))).property;
    expect((await patchLease(owner, lease.id, { property_id: theirs.id })).status).toBe(400);
    const mine = (await json(await addProperty(owner, TORONTO))).property;
    const attached = await json(await patchLease(owner, lease.id, { property_id: mine.id }));
    expect(attached.lease).toMatchObject({ status: "active", property_id: mine.id });
  });

  it("L5. leases on one property can't overlap; back-to-back leases are fine", async () => {
    const { propertyId } = await readyLease(owner, { start: "2027-01-01", end: "2027-06-30" });
    const overlapping = (await json(await upload(owner, { start: "2027-06-15", end: "2027-12-31" }))).lease;
    const res = await patchLease(owner, overlapping.id, { property_id: propertyId });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/overlap/);
    const monthToMonth = (await json(await upload(owner, { start: "2026-01-01", end: "" }))).lease;
    expect((await patchLease(owner, monthToMonth.id, { property_id: propertyId })).status).toBe(400);
    const next = (await json(await upload(owner, { start: "2027-07-01", end: "" }))).lease;
    expect((await patchLease(owner, next.id, { property_id: propertyId })).status).toBe(200);
  });

  it("L6. shares that don't add up to the total rent warn, and the invite still goes out", async () => {
    const { leaseId } = await readyLease(owner, { rent: "2450" });
    const res = await json(await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1200" }));
    expect(res.status).toBe(200);
    expect(res.warning).toBe("The tenants' shares add up to $1,200.00, and the lease's total rent is $2,450.00.");
    expect(outside.emails).toHaveLength(1);
    const second = await json(await invite(owner, leaseId, { first_name: "Bo", last_name: "Test", email: "bo@example.com", rent: "1250" }));
    expect(second.warning).toBeUndefined();
  });

  it("L7. the lease PDF downloads only for its owner and that lease's own tenants", async () => {
    const { leaseId, propertyId } = await readyLease(owner, { start: "2027-01-01", end: "2027-06-30" });
    await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "2450" });
    const ada = cookieOf(await acceptInvite("ada@example.com", inviteCode("ada@example.com")));
    // A tenant on the next lease of the same property.
    const later = (await json(await upload(owner, { start: "2027-07-01", end: "2027-12-31" }))).lease;
    await patchLease(owner, later.id, { property_id: propertyId });
    await invite(owner, later.id, { first_name: "Bo", last_name: "Test", email: "bo@example.com", rent: "2450" });
    const bo = cookieOf(await acceptInvite("bo@example.com", inviteCode("bo@example.com")));
    const other = await secondOwner();

    const path = `/api/portal/leases/${leaseId}/file`;
    const mine = await call(path, { cookie: owner });
    expect(mine.status).toBe(200);
    expect(mine.headers.get("Content-Type")).toBe("application/pdf");
    expect(mine.headers.get("Content-Disposition")).toBe('attachment; filename="Lease-2027.pdf"');
    expect(mine.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(mine.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(await mine.text()).toContain("%PDF-1.7");
    expect((await call(path, { cookie: ada })).status).toBe(200);
    expect((await call(path, { cookie: bo })).status).toBe(404);
    expect((await call(path, { cookie: other })).status).toBe(404);
    expect((await call(path)).status).toBe(401);
  });

  it("L8. a new PDF becomes version 2; version 1 is kept; only the owner can replace it", async () => {
    const lease = (await json(await upload(owner))).lease;
    const v2 = await json(await upload(owner, { path: `/api/portal/leases/${lease.id}/file`, file: PDF("version two"), name: "Lease v2.pdf" }));
    expect(v2.version).toBe(2);
    const files = (await overview(owner)).leases[0].files;
    expect(files.map((f) => [f.version, f.file_name])).toEqual([[2, "Lease-v2.pdf"], [1, "Lease-2027.pdf"]]);
    expect(await (await call(`/api/portal/leases/${lease.id}/file`, { cookie: owner })).text()).toContain("version two");
    expect(await (await call(`/api/portal/leases/${lease.id}/file?v=1`, { cookie: owner })).text()).not.toContain("version two");
    const other = await secondOwner();
    expect((await upload(other, { path: `/api/portal/leases/${lease.id}/file` })).status).toBe(404);
  });

  it("L9. ending a month-to-month lease sets its end date; past the end, it shows as ended", async () => {
    const { leaseId } = await readyLease(owner, { start: "2025-01-01", end: "" });
    const ended = await json(await patchLease(owner, leaseId, { end_date: "2026-01-31" }));
    expect(ended.lease.end_date).toBe("2026-01-31");
    expect((await overview(owner)).leases[0].status).toBe("ended");
  });

  it("L10. the logs never hold a lease's file name, storage key, address or amounts", async () => {
    const lines = [];
    for (const level of ["log", "info", "warn", "error"]) {
      vi.spyOn(console, level).mockImplementation((...args) => lines.push(args.map(String).join(" ")));
    }
    const { leaseId } = await readyLease(owner);
    await upload(owner, { file: new Uint8Array([1, 2, 3]), name: "Secret name.pdf" });
    await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "2450" });
    const key = (await env.DB.prepare("SELECT r2_key FROM lease_files").first()).r2_key;
    const all = lines.join("\n");
    for (const secret of ["Secret", "Lease-2027", key, "1 Test Street", "2450", "ada@example.com"]) {
      expect(all).not.toContain(secret);
    }
  });

  it("refuses uploads and edits from another site", async () => {
    const res = await call("/api/portal/leases", { method: "PUT", origin: "https://evil.example", cookie: owner, raw: PDF() });
    expect(res.status).toBe(403);
  });
});

describe("B. Properties", () => {
  it("B1. a Canadian property gets CAD and Toronto time; B2. a U.S. one gets USD and its state's time", async () => {
    const ca = (await json(await addProperty(owner, TORONTO))).property;
    expect(ca).toMatchObject({ currency: "CAD", timezone: "America/Toronto", postal_code: "M5V 2T6" });
    const us = (await json(await addProperty(owner, ATLANTA))).property;
    expect(us).toMatchObject({ currency: "USD", timezone: "America/New_York", postal_code: "30303" });
  });

  const postal = [
    ["CA", "M2R 1G6", "M2R 1G6"], ["CA", "m2r1g6", "M2R 1G6"], ["CA", "12345", null], ["CA", "D2R 1G6", null],
    ["US", "30126", "30126"], ["US", "30126-1234", "30126-1234"], ["US", "M2R 1G6", null], ["US", "3012", null],
  ];
  for (const [country, code, expected] of postal) {
    it(`B3. ${country} postal code "${code}" ${expected ? "passes" : "is refused"}`, async () => {
      const base = country === "CA" ? TORONTO : ATLANTA;
      const res = await json(await addProperty(owner, { ...base, postal_code: code }));
      if (expected) expect(res.property.postal_code).toBe(expected);
      else expect(res.fields).toEqual(["postal_code"]);
    });
  }

  it("B4. each missing field is named", async () => {
    const res = await json(await addProperty(owner, { country: "CA" }));
    expect(res.status).toBe(400);
    expect(res.fields).toEqual(["street", "city", "region", "postal_code"]);
    expect((await json(await addProperty(owner, { ...TORONTO, region: "GA" }))).fields).toEqual(["region"]);
    expect((await json(await addProperty(owner, { ...TORONTO, country: "MX" }))).fields).toContain("country");
  });

  it("B5. HTML typed into a field is kept as plain text and escaped in the invite email", async () => {
    const lease = (await json(await upload(owner))).lease;
    const prop = (await json(await addProperty(owner, { ...TORONTO, unit_label: "<script>alert(1)</script>" }))).property;
    expect(prop.unit_label).toBe("<script>alert(1)</script>");
    await patchLease(owner, lease.id, { property_id: prop.id });
    await invite(owner, lease.id, { first_name: "<b>Ada</b>", last_name: "Test", email: "ada@example.com", rent: "2450" });
    const mail = outside.emails[0];
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;script&gt;");
    expect(mail.html).toContain("&lt;b&gt;Ada&lt;/b&gt;");
  });

  it("B6. edits are saved; another owner gets 'not found' for reading, editing and removing", async () => {
    const prop = (await json(await addProperty(owner, TORONTO))).property;
    const edited = await json(await call(`/api/portal/properties/${prop.id}`, { method: "PATCH", cookie: owner, body: { unit_label: "Bsmt" } }));
    expect(edited.property).toMatchObject({ unit_label: "Bsmt", street: "1 Test Street" });
    const other = await secondOwner();
    expect((await overview(other)).properties).toEqual([]);
    expect((await call(`/api/portal/properties/${prop.id}`, { method: "PATCH", cookie: other, body: { city: "X" } })).status).toBe(404);
    expect((await call(`/api/portal/properties/${prop.id}`, { method: "DELETE", cookie: other })).status).toBe(404);
  });

  it("B7. a property with a lease can't be removed; without one, it can", async () => {
    const { propertyId } = await readyLease(owner);
    expect((await call(`/api/portal/properties/${propertyId}`, { method: "DELETE", cookie: owner })).status).toBe(409);
    const spare = (await json(await addProperty(owner, ATLANTA))).property;
    expect((await call(`/api/portal/properties/${spare.id}`, { method: "DELETE", cookie: owner })).status).toBe(200);
    expect((await overview(owner)).properties).toHaveLength(1);
  });

  it("B8. the country can't change once the property's lease has tenants", async () => {
    const { leaseId, propertyId } = await readyLease(owner);
    const path = `/api/portal/properties/${propertyId}`;
    await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "2450" });
    const res = await json(await call(path, { method: "PATCH", cookie: owner, body: { ...ATLANTA } }));
    expect(res.status).toBe(400);
    expect(res.fields).toEqual(["country"]);
  });
});

describe("C. Invites and tenants", () => {
  it("C1 and G1. an invite makes an invited tenant, stores only the link's hash, and emails the link from accounts@", async () => {
    const { leaseId } = await readyLease();
    const res = await json(await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "Ada@Example.com", rent: "1,225.50" }));
    expect(res.tenant).toMatchObject({ status: "invited", email: "ada@example.com", rent_cents: 122550 });
    const mail = outside.emails[0];
    expect(mail.from).toBe(ACCOUNTS_FROM);
    expect(mail.to).toEqual(["ada@example.com"]);
    expect(mail.subject).toBe("Pat invited you to Prospect Horizon Properties");
    expect(mail.text).toContain("Hi Ada,");
    expect(mail.text).toContain("Pat set up your lease for Main, 1 Test Street, Toronto on Prospect Horizon Properties.");
    expect(mail.text).toContain("Your share of the rent is $1,225.50 CAD a month, due on the 1st.");
    expect(mail.text).toContain("Sign up with this email address, ada@example.com.");
    expect(mail.text).toMatch(/\n\nProspect Horizon Properties\nText \(470\) 470-4669$/);
    const code = inviteCode("ada@example.com");
    const stored = (await env.DB.prepare("SELECT token_hash FROM tenant_invites").all()).results;
    expect(stored).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain(code);
  });

  it("C2. two or three tenants on one lease each have their own share; the owner sees each, their sum and the total", async () => {
    const { leaseId } = await readyLease(owner, { rent: "3000" });
    for (const [name, rent] of [["ada", "1000"], ["bo", "1000"], ["cy", "1000"]]) {
      await invite(owner, leaseId, { first_name: name, last_name: "Test", email: `${name}@example.com`, rent });
    }
    const lease = (await overview(owner)).leases[0];
    expect(lease.tenants.map((t) => t.rent_cents)).toEqual([100000, 100000, 100000]);
    expect(lease).toMatchObject({ shares_cents: 300000, total_rent_cents: 300000, shares_match: true });
  });

  const badInvites = [
    ["a malformed email", { email: "not-an-email" }, ["email"]],
    ["a rent of 0", { rent: "0" }, ["rent"]],
    ["a negative rent", { rent: "-5" }, ["rent"]],
    ["a rent that isn't a number", { rent: "lots" }, ["rent"]],
    ["a rent over $20,000", { rent: "20000.01" }, ["rent"]],
    ["missing names", { first_name: "", last_name: " " }, ["first_name", "last_name"]],
  ];
  for (const [name, change, fields] of badInvites) {
    it(`C3. refuses ${name}`, async () => {
      const { leaseId } = await readyLease();
      const res = await json(await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1000", ...change }));
      expect(res.status).toBe(400);
      expect(res.fields).toEqual(fields);
      expect(outside.emails).toHaveLength(0);
    });
  }

  it("C4. inviting the same email again replaces the old link", async () => {
    const { leaseId } = await readyLease();
    await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1000" });
    const first = inviteCode("ada@example.com");
    await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1100" });
    const second = inviteCode("ada@example.com");
    expect(second).not.toBe(first);
    expect((await call("/api/portal/invite/check", { method: "POST", body: { t: first } })).status).toBe(410);
    expect((await json(await call("/api/portal/invite/check", { method: "POST", body: { t: second } }))).ok).toBe(true);
    expect((await env.DB.prepare("SELECT count(*) AS n, max(rent_cents) AS rent FROM tenants").first())).toEqual({ n: 1, rent: 110000 });
  });

  it("C5. an expired, used or cancelled link is refused with 'Ask your landlord for a new invite'", async () => {
    const { leaseId } = await readyLease();
    await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1000" });
    const code = inviteCode("ada@example.com");
    await env.DB.prepare("UPDATE tenant_invites SET expires_at = ?").bind(new Date(Date.now() - 1000).toISOString()).run();
    const expired = await json(await acceptInvite("ada@example.com", code));
    expect(expired.status).toBe(410);
    expect(expired.message).toBe("This invite has expired or was already used. Ask your landlord for a new invite.");
    expect((await overview(owner)).leases[0].tenants[0].status).toBe("expired");

    await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1000" });
    const fresh = inviteCode("ada@example.com");
    expect((await acceptInvite("ada@example.com", fresh)).status).toBe(200);
    expect((await acceptInvite("ada@example.com", fresh, { uid: "uid-second" })).status).toBe(410);
  });

  it("C6. a Google sign-up with a different email is refused, naming the invited address", async () => {
    const { leaseId } = await readyLease();
    await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1000" });
    outside.users["uid-g"] = firebaseUser("uid-g", "someone-else@example.com");
    const token = await idToken({ sub: "uid-g", email: "someone-else@example.com" });
    const res = await json(await call("/api/portal/session", { method: "POST", body: { idToken: token, as: "tenant", invite: inviteCode("ada@example.com") } }));
    expect(res.status).toBe(403);
    expect(res.message).toBe("Use ada@example.com to accept this invite. It's the address your landlord invited.");
    expect((await env.DB.prepare("SELECT status FROM tenants").first()).status).toBe("invited");
  });

  it("C7. the sign-up page gets the invited email and first name from the link, and nothing else", async () => {
    const { leaseId } = await readyLease();
    await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1000" });
    const res = await json(await call("/api/portal/invite/check", { method: "POST", body: { t: inviteCode("ada@example.com") } }));
    expect(res).toEqual({ status: 200, ok: true, email: "ada@example.com", first_name: "Ada" });
    expect((await call("/api/portal/invite/check", { method: "POST", origin: "https://evil.example", body: { t: "x" } })).status).toBe(403);
  });

  it("A6. a password sign-up from the invite makes the tenant active and marks the email checked; later sign-ins need no link", async () => {
    const { leaseId } = await readyLease();
    await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1000" });
    const res = await acceptInvite("ada@example.com", inviteCode("ada@example.com"), { uid: "uid-ada" });
    expect(await res.json()).toEqual({ ok: true, home: "/tenants" });
    expect(outside.updates).toEqual([{ localId: "uid-ada", emailVerified: true }]);
    const me = await json(await call("/api/portal/me", { cookie: cookieOf(res) }));
    expect(me).toMatchObject({ owner: false, tenant: true, email: "ada@example.com" });
    const again = await idToken({ sub: "uid-ada", email: "ada@example.com", email_verified: false, firebase: { sign_in_provider: "password" } });
    expect((await call("/api/portal/session", { method: "POST", body: { idToken: again, as: "tenant" } })).status).toBe(200);
    expect((await call("/api/portal/session", { method: "POST", body: { idToken: again, as: "owner" } })).status).toBe(403);
  });

  it("C8. one person invited to two leases gets one account with two tenancies", async () => {
    const a = await readyLease(owner, { property: TORONTO });
    const b = await readyLease(owner, { property: ATLANTA });
    await invite(owner, a.leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1000" });
    const first = inviteCode("ada@example.com");
    await invite(owner, b.leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "900" });
    const second = inviteCode("ada@example.com");
    await acceptInvite("ada@example.com", first, { uid: "uid-ada", google: true });
    const res = await acceptInvite("ada@example.com", second, { uid: "uid-ada", google: true });
    expect((await env.DB.prepare("SELECT count(*) AS n FROM accounts WHERE email = 'ada@example.com'").first()).n).toBe(1);
    const mine = await json(await call("/api/portal/tenant", { cookie: cookieOf(res) }));
    expect(mine.leases.map((l) => [l.city, l.rent_cents, l.currency]).sort()).toEqual([["Atlanta", 90000, "USD"], ["Toronto", 100000, "CAD"]]);
  });

  it("C9. the owner can resend or cancel a pending invite", async () => {
    const { leaseId } = await readyLease();
    const t = (await json(await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1000" }))).tenant;
    const old = inviteCode("ada@example.com");
    expect((await call(`/api/portal/tenants/${t.id}/resend`, { method: "POST", cookie: owner })).status).toBe(200);
    expect(outside.emails).toHaveLength(2);
    expect((await call("/api/portal/invite/check", { method: "POST", body: { t: old } })).status).toBe(410);
    const fresh = inviteCode("ada@example.com");
    expect((await call(`/api/portal/tenants/${t.id}/cancel`, { method: "POST", cookie: owner })).status).toBe(200);
    expect((await call("/api/portal/invite/check", { method: "POST", body: { t: fresh } })).status).toBe(410);
    expect((await overview(owner)).leases[0].tenants).toEqual([]);
    const other = await secondOwner();
    expect((await call(`/api/portal/tenants/${t.id}/resend`, { method: "POST", cookie: other })).status).toBe(404);
  });

  it("C10. an owner can send at most 20 invites an hour", async () => {
    const { leaseId } = await readyLease();
    for (let i = 0; i < 20; i++) {
      const res = await invite(owner, leaseId, { first_name: "T", last_name: `${i}`, email: `t${i}@example.com`, rent: "10" });
      expect(res.status).toBe(200);
    }
    expect((await invite(owner, leaseId, { first_name: "T", last_name: "21", email: "t21@example.com", rent: "10" })).status).toBe(429);
  });

  it("C11. co-tenants see only their own share, never each other's names, emails or shares", async () => {
    const { leaseId } = await readyLease(owner, { rent: "2000" });
    await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1200" });
    await invite(owner, leaseId, { first_name: "Bo", last_name: "Other", email: "bo@example.com", rent: "800" });
    const ada = cookieOf(await acceptInvite("ada@example.com", inviteCode("ada@example.com")));
    const mine = await call("/api/portal/tenant", { cookie: ada });
    const text = await mine.text();
    expect(JSON.parse(text).leases).toHaveLength(1);
    expect(JSON.parse(text).leases[0].rent_cents).toBe(120000);
    for (const hidden of ["Bo", "Other", "bo@example.com", "80000", "200000"]) expect(text).not.toContain(hidden);
  });
});

describe("Access", () => {
  it("A10. a tenant calling owner addresses gets 403; a signed-out visitor gets 401", async () => {
    const { leaseId } = await readyLease();
    await invite(owner, leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1000" });
    const ada = cookieOf(await acceptInvite("ada@example.com", inviteCode("ada@example.com")));
    expect((await call("/api/portal/owner", { cookie: ada })).status).toBe(403);
    expect((await addProperty(ada, TORONTO)).status).toBe(403);
    expect((await upload(ada)).status).toBe(403);
    expect((await call("/api/portal/owner")).status).toBe(401);
    expect((await call("/api/portal/tenant")).status).toBe(401);
  });

  it("F2. an owner's overview holds only their own properties, leases and tenants", async () => {
    await readyLease();
    const other = await secondOwner();
    expect(await overview(other)).toEqual({ ok: true, properties: [], leases: [] });
    expect((await overview(owner)).leases).toHaveLength(1);
  });

  it("the owner's seeded email still signs in as owner (milestone 1 unchanged)", async () => {
    const me = await json(await call("/api/portal/me", { cookie: owner }));
    expect(me).toMatchObject({ owner: true, tenant: false, email: OWNER_EMAIL });
  });
});
