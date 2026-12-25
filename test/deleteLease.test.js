// Deleting a lease from the owner page (Hansen, 2026-12-18). Made-up people and addresses only: this folder is public.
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
function upload({ start = "2027-01-01", end = "2027-12-31", path = "/api/portal/leases", cookie = owner } = {}) {
  const file = PDF();
  return call(path, {
    method: "PUT", cookie, raw: file,
    headers: { "Content-Length": String(file.byteLength), "X-Lease-Start": start, "X-Lease-End": end, "X-Lease-Rent": "2450", "X-File-Name": "lease.pdf" },
  });
}
const addProperty = () => call("/api/portal/properties", { method: "POST", cookie: owner, body: TORONTO });
const attach = (leaseId, propertyId) =>
  call(`/api/portal/leases/${leaseId}`, { method: "PATCH", cookie: owner, body: { property_id: propertyId } });
const remove = (leaseId, opts = {}) => call(`/api/portal/leases/${leaseId}`, { method: "DELETE", cookie: owner, ...opts });
const invite = (leaseId, t) => call(`/api/portal/leases/${leaseId}/tenants`, { method: "POST", cookie: owner, body: t });
const overview = async () => (await call("/api/portal/owner", { cookie: owner })).json();
const count = async (sql, ...args) => (await env.DB.prepare(sql).bind(...args).first()).n;

async function readyLease(opts) {
  const lease = (await json(await upload(opts))).lease;
  const prop = (await json(await addProperty())).property;
  expect((await attach(lease.id, prop.id)).status).toBe(200);
  return { leaseId: lease.id, propertyId: prop.id };
}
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
async function secondOwner() {
  await env.DB.prepare("INSERT INTO owners (email, first_name) VALUES ('other-owner@example.com', 'Sam')").run();
  outside.users["uid-owner-b"] = firebaseUser("uid-owner-b", "other-owner@example.com");
  return signInOwner({ sub: "uid-owner-b", email: "other-owner@example.com" });
}

describe("LD. Deleting a lease", () => {
  it("LD1. removes the lease, every version of its PDF, its tenants and their invites; the property stays", async () => {
    const { leaseId, propertyId } = await readyLease();
    expect((await upload({ path: `/api/portal/leases/${leaseId}/file` })).status).toBe(200); // version 2
    // What was read from the PDF, joined to the lease.
    await env.DB.prepare("INSERT INTO lease_reads (owner_id, lease_id, found_json) SELECT owner_id, id, '{\"tenants\":[]}' FROM leases WHERE id = ?")
      .bind(leaseId).run();
    await invite(leaseId, { tenants: [
      { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1225" },
      { first_name: "Bo", last_name: "Test", email: "bo@example.com", rent: "1225" },
    ] });
    await acceptInvite("ada@example.com");
    const keys = (await env.DB.prepare("SELECT r2_key FROM lease_files WHERE lease_id = ?").bind(leaseId).all()).results.map((f) => f.r2_key);
    expect(keys).toHaveLength(2);
    for (const key of keys) expect(await env.LEASES.head(key)).not.toBeNull();

    const res = await json(await remove(leaseId));
    expect(res).toEqual({ status: 200, ok: true });
    expect(await count("SELECT count(*) AS n FROM leases WHERE id = ?", leaseId)).toBe(0);
    expect(await count("SELECT count(*) AS n FROM lease_files WHERE lease_id = ?", leaseId)).toBe(0);
    expect(await count("SELECT count(*) AS n FROM tenants WHERE lease_id = ?", leaseId)).toBe(0);
    expect(await count("SELECT count(*) AS n FROM tenant_invites")).toBe(0);
    for (const key of keys) expect(await env.LEASES.head(key)).toBeNull();
    // The reading is kept, emptied, so it still counts toward the hourly limit on paid readings.
    const reading = await env.DB.prepare("SELECT lease_id, found_json FROM lease_reads").first();
    expect(reading).toEqual({ lease_id: null, found_json: null });

    const after = await overview();
    expect(after.leases).toEqual([]);
    expect(after.properties.map((p) => [p.id, p.has_lease])).toEqual([[propertyId, false]]);
    // With no lease left, the property can now be removed (B7).
    expect((await call(`/api/portal/properties/${propertyId}`, { method: "DELETE", cookie: owner })).status).toBe(200);
  });

  it("LD2. a tenant who joined loses the lease but keeps their account; an unaccepted invite stops working", async () => {
    const { leaseId } = await readyLease();
    await invite(leaseId, { tenants: [
      { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "1225" },
      { first_name: "Bo", last_name: "Test", email: "bo@example.com", rent: "1225" },
    ] });
    const ada = await acceptInvite("ada@example.com");
    const boCode = inviteCode("bo@example.com");
    expect((await call(`/api/portal/leases/${leaseId}/file`, { cookie: ada })).status).toBe(200);

    expect((await remove(leaseId)).status).toBe(200);
    // Ada is still signed in, but on no lease: the tenant page says so, as for any account without a lease.
    expect((await call("/api/portal/tenant", { cookie: ada })).status).toBe(403);
    expect((await call(`/api/portal/leases/${leaseId}/file`, { cookie: ada })).status).toBe(404);
    expect((await call("/api/portal/invite/check", { method: "POST", body: { t: boCode } })).status).toBe(410);
    expect(await count("SELECT count(*) AS n FROM accounts WHERE email = 'ada@example.com'")).toBe(1);
  });

  it("LD3. after deleting a lease with no end date, a new lease can take its property", async () => {
    const { leaseId, propertyId } = await readyLease({ start: "2025-12-01", end: "" });
    const next = (await json(await upload({ start: "2027-02-01", end: "2028-01-31" }))).lease;
    const refused = await json(await attach(next.id, propertyId));
    expect(refused.status).toBe(400);
    expect(refused.error).toBe("These dates overlap another lease on this property.");

    expect((await remove(leaseId)).status).toBe(200);
    expect((await attach(next.id, propertyId)).status).toBe(200);
    expect((await overview()).leases.map((l) => [l.id, l.status])).toEqual([[next.id, "active"]]);
  });

  it("LD4. only the lease's owner can delete it, from this site; nothing is removed otherwise", async () => {
    const { leaseId } = await readyLease();
    await invite(leaseId, { first_name: "Ada", last_name: "Test", email: "ada@example.com", rent: "2450" });
    const ada = await acceptInvite("ada@example.com");
    const other = await secondOwner();
    const key = (await env.DB.prepare("SELECT r2_key FROM lease_files WHERE lease_id = ?").bind(leaseId).first()).r2_key;

    expect((await remove(leaseId, { cookie: other })).status).toBe(404);
    expect((await remove(leaseId, { cookie: ada })).status).toBe(403);
    expect((await call(`/api/portal/leases/${leaseId}`, { method: "DELETE" })).status).toBe(401);
    expect((await remove(leaseId, { origin: "https://evil.example" })).status).toBe(403);
    expect((await remove(leaseId + 100)).status).toBe(404);
    expect((await call(`/api/portal/leases/${leaseId}`, { cookie: owner })).status).toBe(405);
    expect(await count("SELECT count(*) AS n FROM leases WHERE id = ?", leaseId)).toBe(1);
    expect(await count("SELECT count(*) AS n FROM tenants WHERE lease_id = ?", leaseId)).toBe(1);
    expect(await env.LEASES.head(key)).not.toBeNull();
  });

  it("LD5. if storage won't remove a PDF, the lease is still deleted, and the log names no file", async () => {
    const { leaseId } = await readyLease();
    const key = (await env.DB.prepare("SELECT r2_key FROM lease_files WHERE lease_id = ?").bind(leaseId).first()).r2_key;
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const brokenStorage = Object.create(env.LEASES, { delete: { value: async () => { throw new Error(`can't remove ${key}`); } } });
    const res = await remove(leaseId, { envOverride: { LEASES: brokenStorage } });
    expect(res.status).toBe(200);
    expect(await count("SELECT count(*) AS n FROM leases WHERE id = ?", leaseId)).toBe(0);
    const logged = log.mock.calls.flat().join(" ");
    expect(logged).toContain("lease delete");
    expect(logged).not.toContain(key);
    expect(logged).not.toContain("lease.pdf");
  });

});
