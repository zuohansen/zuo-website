// How the tenants owe the rent (joint: every tenant owes the whole rent, or each only their share), and inviting several
// tenants in one send (Hansen, 2026-12-18). Made-up people and addresses only: this folder is public.
import { env } from "cloudflare:test";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { idToken, fakeOutside, firebaseUser, call, resetPortal, signInOwner } from "./helpers.js";

const PDF = () => new TextEncoder().encode("%PDF-1.7\n% test lease\n%%EOF\n");
const TORONTO = { unit_label: "Main", street: "1 Test Street", city: "Toronto", region: "ON", postal_code: "m5v2t6", country: "CA" };

let outside;
let owner;
beforeEach(async () => {
  await resetPortal();
  outside = fakeOutside({ users: { "uid-owner": firebaseUser("uid-owner") } });
  owner = await signInOwner();
});
afterEach(() => vi.restoreAllMocks());

const json = async (res) => ({ status: res.status, ...(await res.json()) });
function upload({ joint } = {}) {
  const file = PDF();
  const headers = {
    "Content-Length": String(file.byteLength), "X-Lease-Start": "2027-01-01", "X-Lease-End": "2027-12-31",
    "X-Lease-Rent": "2450", "X-File-Name": "lease.pdf",
  };
  if (joint !== undefined) headers["X-Lease-Joint"] = joint;
  return call("/api/portal/leases", { method: "PUT", cookie: owner, raw: file, headers });
}
async function readyLease({ joint } = {}) {
  const lease = (await json(await upload({ joint }))).lease;
  const prop = (await json(await call("/api/portal/properties", { method: "POST", cookie: owner, body: TORONTO }))).property;
  expect((await call(`/api/portal/leases/${lease.id}`, { method: "PATCH", cookie: owner, body: { property_id: prop.id } })).status).toBe(200);
  return lease.id;
}
const invite = (leaseId, body) => call(`/api/portal/leases/${leaseId}/tenants`, { method: "POST", cookie: owner, body });
const overview = async () => (await call("/api/portal/owner", { cookie: owner })).json();
const tenantRows = async (leaseId) =>
  (await env.DB.prepare("SELECT first_name, email, rent_cents, status FROM tenants WHERE lease_id = ? ORDER BY id").bind(leaseId).all()).results;
const inviteCode = (to) => {
  const mail = [...outside.emails].reverse().find((e) => e.to[0] === to);
  return mail.text.match(/\/tenants\/invite\?t=([A-Za-z0-9_-]+)/)[1];
};
async function acceptInvite(email) {
  const uid = `uid-${email}`;
  outside.users[uid] = firebaseUser(uid, email);
  const token = await idToken({ sub: uid, email, email_verified: false, firebase: { sign_in_provider: "password" } });
  const res = await call("/api/portal/session", { method: "POST", body: { idToken: token, as: "tenant", invite: inviteCode(email) } });
  expect(res.status).toBe(200);
  return res.headers.get("Set-Cookie").split(";")[0];
}

describe("J. How the tenants owe the rent", () => {
  it("J1. a lease records the owner's choice; without one it's 'each owes only their share'", async () => {
    expect((await json(await upload({ joint: "1" }))).lease.joint).toBe(true);
    expect((await json(await upload({ joint: "0" }))).lease.joint).toBe(false);
    expect((await json(await upload())).lease.joint).toBe(false);
    const leases = (await overview()).leases;
    expect(leases.map((l) => l.joint).sort()).toEqual([false, false, true]);
  });

  it("J2. the owner can change the choice on the lease", async () => {
    const id = await readyLease({ joint: "0" });
    const res = await json(await call(`/api/portal/leases/${id}`, { method: "PATCH", cookie: owner, body: { joint: true } }));
    expect(res.lease.joint).toBe(true);
    expect((await overview()).leases[0].joint).toBe(true);
    await call(`/api/portal/leases/${id}`, { method: "PATCH", cookie: owner, body: { joint: false } });
    expect((await overview()).leases[0].joint).toBe(false);
    // Other changes keep the choice.
    await call(`/api/portal/leases/${id}`, { method: "PATCH", cookie: owner, body: { joint: true } });
    await call(`/api/portal/leases/${id}`, { method: "PATCH", cookie: owner, body: { total_rent: "2500" } });
    expect((await overview()).leases[0].joint).toBe(true);
  });

  it("J3. on a joint lease no share is asked: each tenant owes the total, the email says so, and there's no shares warning", async () => {
    const id = await readyLease({ joint: "1" });
    const res = await json(await invite(id, { first_name: "Avery", last_name: "Sample", email: "avery@example.com" }));
    expect(res.status).toBe(200);
    expect(res.warning).toBeUndefined();
    expect(await tenantRows(id)).toEqual([{ first_name: "Avery", email: "avery@example.com", rent_cents: 245000, status: "invited" }]);
    const mail = outside.emails.at(-1);
    expect(mail.text).toContain("The rent is $2,450.00 CAD a month, due on the 1st. Every tenant on the lease owes the whole rent.");
    expect(mail.text).not.toContain("Your share");

    // The tenant's page shows the whole rent.
    const tenant = await acceptInvite("avery@example.com");
    const page = await json(await call("/api/portal/tenant", { cookie: tenant }));
    expect(page.leases[0].joint).toBe(1);
    expect(page.leases[0].total_rent_cents).toBe(245000);
  });

  it("J4. on a lease of shares, each invite still needs its share", async () => {
    const id = await readyLease({ joint: "0" });
    const one = await json(await invite(id, { first_name: "Avery", last_name: "Sample", email: "avery@example.com" }));
    expect(one.status).toBe(400);
    expect(one.fields).toEqual(["rent"]);
    const ok = await invite(id, { first_name: "Avery", last_name: "Sample", email: "avery@example.com", rent: "1225" });
    expect(ok.status).toBe(200);
    expect(outside.emails.at(-1).text).toContain("Your share of the rent is $1,225.00 CAD a month");
  });
});

describe("K. Inviting several tenants at once", () => {
  it("K1. three tenants in one send: each gets their own invite, and the shares warning covers them all", async () => {
    const id = await readyLease({ joint: "0" });
    const res = await json(await invite(id, { tenants: [
      { first_name: "Avery", last_name: "Sample", email: "avery@example.com", rent: "1000" },
      { first_name: "Jordan", last_name: "Example", email: "jordan@example.com", rent: "1000" },
      { first_name: "Riley", last_name: "Test", email: "riley@example.com", rent: "400" },
    ] }));
    expect(res.status).toBe(200);
    expect(res.tenants.map((t) => t.first_name)).toEqual(["Avery", "Jordan", "Riley"]);
    expect(outside.emails.map((e) => e.to[0])).toEqual(["avery@example.com", "jordan@example.com", "riley@example.com"]);
    expect(res.warning).toBe("The tenants' shares add up to $2,400.00, and the lease's total rent is $2,450.00.");
    expect((await tenantRows(id)).map((t) => t.rent_cents)).toEqual([100000, 100000, 40000]);
  });

  it("K2. one mistake sends nothing, and the answer names each row to fix", async () => {
    const id = await readyLease({ joint: "0" });
    const res = await json(await invite(id, { tenants: [
      { first_name: "Avery", last_name: "Sample", email: "avery@example.com", rent: "1225" },
      { first_name: "Jordan", last_name: "", email: "not an email", rent: "1225" },
      { first_name: "Riley", last_name: "Test", email: "AVERY@example.com", rent: "1225" },
      { first_name: "Sam", last_name: "Test", email: "sam@example.com", rent: "0" },
    ] }));
    expect(res.status).toBe(400);
    expect(res.error).toBe("Some details need fixing. No invites were sent.");
    expect(res.rows).toEqual([
      { index: 1, fields: ["last_name", "email"], error: "" },
      { index: 2, fields: ["email"], error: "This email is already on another row." },
      { index: 3, fields: ["rent"], error: "" },
    ]);
    expect(await tenantRows(id)).toEqual([]);
    expect(outside.emails).toEqual([]);
  });

  it("K3. a joint lease takes several tenants with no shares", async () => {
    const id = await readyLease({ joint: "1" });
    const res = await json(await invite(id, { tenants: [
      { first_name: "Avery", last_name: "Sample", email: "avery@example.com" },
      { first_name: "Jordan", last_name: "Example", email: "jordan@example.com" },
    ] }));
    expect(res.status).toBe(200);
    expect(res.warning).toBeUndefined();
    expect((await tenantRows(id)).map((t) => t.rent_cents)).toEqual([245000, 245000]);
  });

  it("K4. a tenant who has already joined is named on their row", async () => {
    const id = await readyLease({ joint: "1" });
    await invite(id, { first_name: "Avery", last_name: "Sample", email: "avery@example.com" });
    await acceptInvite("avery@example.com");
    const res = await json(await invite(id, { tenants: [
      { first_name: "Jordan", last_name: "Example", email: "jordan@example.com" },
      { first_name: "Avery", last_name: "Sample", email: "avery@example.com" },
    ] }));
    expect(res.status).toBe(400);
    expect(res.rows).toEqual([{ index: 1, fields: ["email"], error: "This tenant has already joined the lease." }]);
  });

  it("K5. up to 8 at a time, and at least one", async () => {
    const id = await readyLease({ joint: "1" });
    const nine = Array.from({ length: 9 }, (_, i) => ({ first_name: `T${i}`, last_name: "Test", email: `t${i}@example.com` }));
    expect((await json(await invite(id, { tenants: nine }))).error).toBe("Invite up to 8 tenants at a time.");
    expect((await invite(id, { tenants: [] })).status).toBe(400);
    expect(await tenantRows(id)).toEqual([]);
  });

  it("K6. the hourly limit of 20 invites counts every tenant in the send", async () => {
    const id = await readyLease({ joint: "1" });
    const t = await env.DB.prepare("INSERT INTO tenants (lease_id, first_name, last_name, email, rent_cents) VALUES (?, 'Old', 'Test', 'old@example.com', 1) RETURNING id")
      .bind(id).first();
    for (let i = 0; i < 18; i++) {
      await env.DB.prepare("INSERT INTO tenant_invites (tenant_id, token_hash, expires_at) VALUES (?, ?, '2099-01-01T00:00:00Z')")
        .bind(t.id, `hash-${i}`).run();
    }
    const three = ["a", "b", "c"].map((x) => ({ first_name: x, last_name: "Test", email: `${x}@example.com` }));
    expect((await invite(id, { tenants: three })).status).toBe(429);
    expect((await tenantRows(id)).length).toBe(1);
    expect((await invite(id, { tenants: three.slice(0, 2) })).status).toBe(200);
  });
});
