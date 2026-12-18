// Reading a lease PDF (Hansen, 2026-12-18): the owner picks the lease, Claude reads it, and the page fills in what it
// found for the owner to check. Anthropic's API is faked (test/helpers.js). Made-up people and addresses only: this
// folder is public.
import { env } from "cloudflare:test";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { fakeOutside, firebaseUser, call, resetPortal, signInOwner } from "./helpers.js";

const PDF = (extra = "") => new TextEncoder().encode(`%PDF-1.7\n% test lease ${extra}\n%%EOF\n`);
const b64 = (bytes) => btoa(String.fromCharCode(...bytes));

// What Claude gives back for a made-up Toronto lease.
const GOOD = {
  is_lease: true,
  start_date: "2027-02-01",
  end_date: "2028-01-31",
  month_to_month: false,
  monthly_rent: "2450.00",
  rent_due_day: 1,
  joint: true,
  address: { unit: "Main", street: "1 Test Street", city: "Toronto", region: "ON", postal_code: "m5v2t6", country: "CA" },
  tenants: [
    { first_name: "Avery", last_name: "Sample", email: "Avery.Sample@example.com" },
    { first_name: "Jordan", last_name: "Example", email: null },
  ],
};

let outside;
let owner;
let logged;
beforeEach(async () => {
  await resetPortal();
  outside = fakeOutside({ users: { "uid-owner": firebaseUser("uid-owner") } });
  outside.claudeAnswer = { found: GOOD };
  owner = await signInOwner();
  logged = [];
  vi.spyOn(console, "log").mockImplementation((...args) => logged.push(args.map(String).join(" ")));
  vi.spyOn(console, "error").mockImplementation((...args) => logged.push(args.map(String).join(" ")));
});
afterEach(() => vi.restoreAllMocks());

const json = async (res) => ({ status: res.status, ...(await res.json()) });
const read = (cookie, { file = PDF(), envOverride, origin } = {}) =>
  call("/api/portal/leases/read", {
    method: "PUT", cookie, raw: file, origin, envOverride,
    headers: { "Content-Length": String(file.byteLength) },
  });
function addLease(cookie, readId, { start = "2027-02-01", end = "2028-01-31", rent = "2450" } = {}) {
  const file = PDF();
  return call("/api/portal/leases", {
    method: "PUT", cookie, raw: file,
    headers: {
      "Content-Length": String(file.byteLength), "X-Lease-Start": start, "X-Lease-End": end, "X-Lease-Rent": rent,
      "X-File-Name": "lease.pdf", ...(readId ? { "X-Lease-Read": String(readId) } : {}),
    },
  });
}
const overview = async (cookie) => (await call("/api/portal/owner", { cookie })).json();
const readings = async () => (await env.DB.prepare("SELECT * FROM lease_reads ORDER BY id").all()).results;

describe("R. Reading a lease PDF", () => {
  it("R1. sends the PDF to Claude and gives back what it found, cleaned", async () => {
    const file = PDF("one");
    const res = await json(await read(owner, { file }));
    expect(res.status).toBe(200);
    expect(res.found).toEqual({
      start_date: "2027-02-01",
      end_date: "2028-01-31",
      month_to_month: false,
      total_rent: "2450.00",
      rent_due_day: 1,
      joint: true,
      address: { unit_label: "Main", street: "1 Test Street", city: "Toronto", region: "ON", postal_code: "M5V 2T6", country: "CA" },
      tenants: [
        { first_name: "Avery", last_name: "Sample", email: "avery.sample@example.com" },
        { first_name: "Jordan", last_name: "Example", email: null },
      ],
    });

    // One call to Claude Haiku 5.5, with the PDF as a document and the answer held to a JSON schema.
    expect(outside.claude).toHaveLength(1);
    const { url, headers, body } = outside.claude[0];
    expect(url).toMatch(/^https:\/\/api\.anthropic\.com\/v1\/messages/);
    expect(headers.get("authorization")).toBe("Bearer sk-ant-test-not-a-real-key");
    expect(headers.get("anthropic-beta")).toBeNull();
    expect(body.model).toBe("claude-haiku-5-5");
    expect(body.fallbacks).toBeUndefined(); // Haiku 5.5 has no server-side fallback
    expect(body.output_config.effort).toBe("medium");
    expect(body.output_config.format.type).toBe("json_schema");
    expect(body.output_config.format.schema.required).toContain("tenants");
    expect(body.thinking).toBeUndefined();
    const [doc, ask] = body.messages[0].content;
    expect(doc).toEqual({ type: "document", source: { type: "base64", media_type: "application/pdf", data: b64(file) } });
    expect(ask.type).toBe("text");

    // The reading is kept, not yet joined to a lease.
    const [row] = await readings();
    expect(row.id).toBe(res.read_id);
    expect(row.lease_id).toBeNull();
    expect(JSON.parse(row.found_json)).toEqual(res.found);

    // Names, emails and addresses never reach the log.
    expect(logged.join("\n")).not.toMatch(/Avery|Sample|Jordan|example\.com|Test Street|M5V/i);
  });

  it("R2. refuses a file that isn't a PDF, without asking Claude", async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    const res = await json(await read(owner, { file: png }));
    expect(res.status).toBe(415);
    expect(outside.claude).toHaveLength(0);
    const empty = await read(owner, { file: new Uint8Array() });
    expect(empty.status).toBe(400);
    expect(outside.claude).toHaveLength(0);
  });

  it("R3. without the API key, reading is off and the lease can still be added by hand", async () => {
    const res = await json(await read(owner, { envOverride: { ANTHROPIC_API_KEY: undefined } }));
    expect(res.status).toBe(503);
    expect(res.error).toBe("reading_off");
    expect(outside.claude).toHaveLength(0);
    expect((await addLease(owner, null)).status).toBe(200);
  });

  it("R4. drops every value that fails the typed rules, never fixing it up", async () => {
    outside.claudeAnswer = { found: {
      is_lease: true,
      start_date: "2027-02-30", // no such day
      end_date: "2026-01-01",
      month_to_month: true,
      monthly_rent: "about 2450",
      rent_due_day: 40,
      address: { unit: null, street: "1 Test Street", city: "Toronto", region: "ZZ", postal_code: "12345", country: "CA" },
      tenants: [
        { first_name: "Avery", last_name: "", email: null },
        { first_name: "Jordan", last_name: "Example", email: "not an email" },
      ],
    } };
    const { found } = await json(await read(owner));
    expect(found).toEqual({
      start_date: null,
      end_date: "2026-01-01", // kept: with no start date, there's nothing to compare it with
      month_to_month: false, // an end date was found, so not month to month
      total_rent: null,
      rent_due_day: null,
      joint: null,
      address: { unit_label: null, street: "1 Test Street", city: "Toronto", region: null, postal_code: null, country: "CA" },
      tenants: [{ first_name: "Jordan", last_name: "Example", email: null }],
    });

    outside.claudeAnswer = { found: { ...GOOD, end_date: "2027-01-01" } }; // ends before it starts
    expect((await json(await read(owner))).found.end_date).toBeNull();

    outside.claudeAnswer = { found: { ...GOOD, joint: false } }; // each tenant owes only their share
    expect((await json(await read(owner))).found.joint).toBe(false);
    outside.claudeAnswer = { found: { ...GOOD, joint: "yes" } }; // not a true or false: dropped
    expect((await json(await read(owner))).found.joint).toBeNull();

    outside.claudeAnswer = { found: { ...GOOD, monthly_rent: "60000.00" } }; // over the $50,000 cap
    expect((await json(await read(owner))).found.total_rent).toBeNull();

    outside.claudeAnswer = { found: { ...GOOD, end_date: null, month_to_month: true } };
    const mtm = (await json(await read(owner))).found;
    expect(mtm.end_date).toBeNull();
    expect(mtm.month_to_month).toBe(true);

    // A document that isn't a lease gives back nothing at all.
    outside.claudeAnswer = { found: { ...GOOD, is_lease: false } };
    expect((await json(await read(owner))).found).toEqual({
      start_date: null, end_date: null, month_to_month: false, total_rent: null, rent_due_day: null, joint: null, address: null, tenants: [],
    });
  });

  it("R5. answers only the signed-in owner, from our own site", async () => {
    expect((await read(null)).status).toBe(401);
    expect((await read(owner, { origin: "https://evil.example" })).status).toBe(403);
    expect(outside.claude).toHaveLength(0);
  });

  it("R6. a failed reading says so, and logs only the kind of failure", async () => {
    outside.claudeAnswer = { status: 401, type: "authentication_error" };
    const refused = await json(await read(owner));
    expect(refused.status).toBe(502);
    expect(refused.error).toBe("We couldn't read this lease.");
    expect(logged.join("\n")).toContain("the API key was refused");

    outside.claudeAnswer = { found: GOOD, stop_reason: "refusal" };
    expect((await read(owner)).status).toBe(502);

    outside.claudeAnswer = { found: "this isn't JSON" };
    expect((await read(owner)).status).toBe(502);

    expect(logged.join("\n")).not.toMatch(/Avery|Sample|example\.com|Test Street/i);
  });

  it("R7. the reading joins the lease it was read for, and only that owner's", async () => {
    const { read_id, found } = await json(await read(owner));
    const lease = (await json(await addLease(owner, read_id))).lease;
    const shown = (await overview(owner)).leases.find((l) => l.id === lease.id);
    expect(shown.found).toEqual(found);

    // A reading joins one lease only.
    const second = (await json(await addLease(owner, read_id, { start: "2028-02-01", end: "2029-01-31" }))).lease;
    expect((await overview(owner)).leases.find((l) => l.id === second.id).found).toBeNull();

    // Another owner's reading never joins this owner's lease.
    const other = await env.DB.prepare("INSERT INTO owners (email, first_name) VALUES ('other@example.com', 'Sam') RETURNING id").first();
    const theirs = await env.DB.prepare("INSERT INTO lease_reads (owner_id, found_json) VALUES (?, ?) RETURNING id")
      .bind(other.id, JSON.stringify(found)).first();
    const third = (await json(await addLease(owner, theirs.id, { start: "2029-02-01", end: "2030-01-31" }))).lease;
    expect((await overview(owner)).leases.find((l) => l.id === third.id).found).toBeNull();
    expect((await env.DB.prepare("SELECT lease_id FROM lease_reads WHERE id = ?").bind(theirs.id).first()).lease_id).toBeNull();
  });

  it("R8. allows 20 readings per owner an hour, failed ones included", async () => {
    const ownerId = (await env.DB.prepare("SELECT id FROM owners LIMIT 1").first()).id;
    for (let i = 0; i < 20; i++) await env.DB.prepare("INSERT INTO lease_reads (owner_id) VALUES (?)").bind(ownerId).run();
    expect((await read(owner)).status).toBe(429);
    expect(outside.claude).toHaveLength(0);
  });

  it("R9. a reading that never joined a lease is deleted after a day", async () => {
    const ownerId = (await env.DB.prepare("SELECT id FROM owners LIMIT 1").first()).id;
    const { lease } = await json(await addLease(owner, null));
    const old = "2020-01-01T00:00:00Z";
    await env.DB.prepare("INSERT INTO lease_reads (owner_id, found_json, created_at) VALUES (?, '{}', ?)").bind(ownerId, old).run();
    await env.DB.prepare("INSERT INTO lease_reads (owner_id, lease_id, found_json, created_at) VALUES (?, ?, '{}', ?)")
      .bind(ownerId, lease.id, old).run();
    await read(owner);
    const left = await readings();
    expect(left.filter((r) => r.created_at === old).map((r) => r.lease_id)).toEqual([lease.id]);
  });
});
