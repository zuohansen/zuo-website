// Tenant portal, milestone 2 (board card #9): leases, properties and tenant invites. The owner adds a lease first (the
// signed PDF, its dates and the total rent), attaches a property, then invites tenants onto the lease, each with their
// own share (Hansen, 2026-12-14). Tenants accept the emailed invite with a password or Google (portal.js) and can then
// download their own lease.
//
// Every owner address answers only for the signed-in owner's own leases and properties: anything else is "not found".
// Addresses, names, emails, amounts and file names stay in the database and storage, never in the logs.

import { ACCOUNTS_FROM, ACCOUNT_SIGNATURE, sameOrigin, emailShape, hourAgo, tag, randomToken, sha256hex, sendEmail, reply } from "./lib.js";
import { currentAccount } from "./portal.js";
import { readLeasePdf } from "./leaseReader.js";

const MAX_LEASE_BYTES = 20 * 1024 * 1024; // 20 MB, the same as estimates
const LEASE_UPLOADS_PER_HOUR = 20; // per owner
const LEASE_READS_PER_HOUR = 20; // per owner: each reading is a paid call to Anthropic's API
const MAX_FOUND_TENANTS = 8;
const INVITES_PER_HOUR = 20; // per owner (test C10)
const MAX_INVITES_AT_ONCE = 8; // tenants in one send from the invite form
const INVITE_DAYS = 7;
const MAX_SHARE_CENTS = 20000_00; // a tenant's share: up to $20,000 a month (test C3)
const MAX_TOTAL_CENTS = 50000_00; // a lease's total rent: up to $50,000 a month

// Provinces and states, with the time zone used to count months (general knowledge; a state split across zones uses
// the zone most of its people live in).
const ZONES = {
  CA: {
    AB: "America/Edmonton", BC: "America/Vancouver", MB: "America/Winnipeg", NB: "America/Moncton",
    NL: "America/St_Johns", NS: "America/Halifax", NT: "America/Yellowknife", NU: "America/Iqaluit",
    ON: "America/Toronto", PE: "America/Halifax", QC: "America/Toronto", SK: "America/Regina", YT: "America/Whitehorse",
  },
  US: Object.fromEntries([
    ..."CT DE DC FL GA IN KY ME MD MA MI NH NJ NY NC OH PA RI SC VT VA WV".split(" ").map((s) => [s, "America/New_York"]),
    ..."AL AR IL IA KS LA MN MS MO NE ND OK SD TN TX WI".split(" ").map((s) => [s, "America/Chicago"]),
    ..."CO ID MT NM UT WY".split(" ").map((s) => [s, "America/Denver"]),
    ["AZ", "America/Phoenix"],
    ..."CA NV OR WA".split(" ").map((s) => [s, "America/Los_Angeles"]),
    ["AK", "America/Anchorage"],
    ["HI", "Pacific/Honolulu"],
  ]),
};
const CURRENCY = { CA: "CAD", US: "USD" };

const notFound = () => reply({ ok: false, error: "Not found." }, 404);
const wrongSite = () => reply({ ok: false, error: "Wrong site." }, 403);
const fieldsWrong = (fields, error = "Some details need fixing.") => reply({ ok: false, error, fields }, 400);
const nowIso = () => new Date().toISOString();
const dayAgo = () => new Date(Date.now() - 86400000).toISOString().replace(/\.\d{3}Z$/, "Z");

// The answer for a milestone 2 address, or null when the address isn't one of these.
export function leaseRoute(request, url, env, ctx) {
  const p = url.pathname;
  const m = (re) => p.match(re);
  const method = request.method;
  let r;
  if (p === "/api/portal/owner" && method === "GET") return ownerOverview(request, env);
  if (p === "/api/portal/properties" && method === "POST") return addProperty(request, env);
  if ((r = m(/^\/api\/portal\/properties\/(\d+)$/))) {
    if (method === "PATCH") return editProperty(request, env, Number(r[1]));
    if (method === "DELETE") return removeProperty(request, env, Number(r[1]));
    return reply({ ok: false, error: "Use PATCH or DELETE." }, 405);
  }
  if (p === "/api/portal/leases" && method === "PUT") return addLease(request, env);
  if (p === "/api/portal/leases/read") {
    if (method === "PUT") return readLease(request, env);
    return reply({ ok: false, error: "Use PUT." }, 405);
  }
  if ((r = m(/^\/api\/portal\/leases\/(\d+)$/))) {
    if (method === "PATCH") return editLease(request, env, Number(r[1]));
    if (method === "DELETE") return deleteLease(request, env, Number(r[1]));
    return reply({ ok: false, error: "Use PATCH or DELETE." }, 405);
  }
  if ((r = m(/^\/api\/portal\/leases\/(\d+)\/file$/))) {
    if (method === "PUT") return replaceLeaseFile(request, env, Number(r[1]));
    if (method === "GET" || method === "HEAD") return downloadLease(request, url, env, Number(r[1]));
    return reply({ ok: false, error: "Use GET or PUT." }, 405);
  }
  if ((r = m(/^\/api\/portal\/leases\/(\d+)\/tenants$/))) {
    if (method === "POST") return inviteTenant(request, env, ctx, Number(r[1]));
    return reply({ ok: false, error: "Use POST." }, 405);
  }
  if ((r = m(/^\/api\/portal\/tenants\/(\d+)\/(resend|cancel)$/))) {
    if (method !== "POST") return reply({ ok: false, error: "Use POST." }, 405);
    return r[2] === "resend" ? resendInvite(request, env, ctx, Number(r[1])) : cancelInvite(request, env, Number(r[1]));
  }
  if (p === "/api/portal/invite/check" && method === "POST") return checkInvite(request, env);
  if (p === "/api/portal/tenant" && method === "GET") return tenantOverview(request, env);
  if (/^\/api\/portal\/(owner|properties|leases|tenants|invite|tenant)\b/.test(p)) {
    return reply({ ok: false, error: "Not found." }, 404);
  }
  return null;
}

// The signed-in owner as { account, ownerId }, or { stop } with the answer to send.
async function owner(request, env, write) {
  if (write && !sameOrigin(request)) return { stop: wrongSite() };
  const account = await currentAccount(request, env);
  if (!account) return { stop: reply({ ok: false, error: "signed_out" }, 401) };
  if (!account.owner_id) return { stop: reply({ ok: false, error: "Owners only." }, 403) };
  return { account, ownerId: account.owner_id };
}

async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

/* ---------- Checks ---------- */

const text = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

// "2450", "2,450.00" or "$2450.5" → cents; NaN when it isn't a positive amount with at most 2 decimals.
export function cents(v) {
  const s = String(v == null ? "" : v).replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  const [whole, frac = ""] = s.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

// A real calendar date written YYYY-MM-DD.
export function isDate(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && v >= "2000-01-01" && v <= "2100-12-31";
}

// Canada: "M2R 1G6" (letters D, F, I, O, Q and U are never used; W and Z never start one). U.S.: "30126" or "30126-1234".
export function postalCode(country, raw) {
  const v = String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
  if (country === "CA") {
    return /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/.test(v) ? `${v.slice(0, 3)} ${v.slice(3)}` : "";
  }
  if (country === "US") return /^\d{5}(-\d{4})?$/.test(v) ? v : "";
  return "";
}

// The property form's fields, checked. Gives back { property } or { fields } naming each field to fix.
function checkProperty(body) {
  const country = body.country === "CA" || body.country === "US" ? body.country : "";
  const region = text(body.region, 2).toUpperCase();
  const p = {
    unit_label: text(body.unit_label, 40),
    street: text(body.street, 120),
    city: text(body.city, 80),
    country,
    region,
    postal_code: postalCode(country, body.postal_code),
  };
  const fields = [];
  if (!p.street) fields.push("street");
  if (!p.city) fields.push("city");
  if (!country) fields.push("country");
  if (!(country && ZONES[country][region])) fields.push("region");
  if (!p.postal_code) fields.push("postal_code");
  if (fields.length) return { fields };
  return { property: { ...p, currency: CURRENCY[country], timezone: ZONES[country][region] } };
}

// The lease's details, checked: start date, end date (empty for month to month) and total monthly rent.
function checkLeaseDetails(start, end, rent) {
  const fields = [];
  const startDate = String(start || "").trim();
  const endDate = String(end || "").trim();
  const total = cents(rent);
  if (!isDate(startDate)) fields.push("start_date");
  if (endDate && (!isDate(endDate) || (isDate(startDate) && endDate <= startDate))) fields.push("end_date");
  if (!(total > 0 && total <= MAX_TOTAL_CENTS)) fields.push("total_rent");
  if (fields.length) return { fields };
  return { lease: { start_date: startDate, end_date: endDate || null, total_rent_cents: total } };
}

// Two leases' dates overlap when each starts on or before the other ends (an empty end means it runs on).
const overlaps = (a, b) => a.start_date <= (b.end_date || "9999-12-31") && b.start_date <= (a.end_date || "9999-12-31");

/* ---------- Properties ---------- */

async function addProperty(request, env) {
  const { stop, ownerId } = await owner(request, env, true);
  if (stop) return stop;
  const body = await readJson(request);
  if (!body) return reply({ ok: false, error: "Send JSON." }, 400);
  const { property: p, fields } = checkProperty(body);
  if (fields) return fieldsWrong(fields);
  const row = await env.DB.prepare(
    `INSERT INTO properties (owner_id, unit_label, street, city, region, postal_code, country, currency, timezone)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`
  ).bind(ownerId, p.unit_label, p.street, p.city, p.region, p.postal_code, p.country, p.currency, p.timezone).first();
  return reply({ ok: true, property: { id: row.id, ...p } });
}

async function editProperty(request, env, id) {
  const { stop, ownerId } = await owner(request, env, true);
  if (stop) return stop;
  const existing = await env.DB.prepare("SELECT * FROM properties WHERE id = ? AND owner_id = ?").bind(id, ownerId).first();
  if (!existing) return notFound();
  const body = await readJson(request);
  if (!body) return reply({ ok: false, error: "Send JSON." }, 400);
  const { property: p, fields } = checkProperty({ ...existing, ...body });
  if (fields) return fieldsWrong(fields);
  // The currency can't change under a tenant: once a lease on the property has tenants, the country is fixed (B8).
  if (p.country !== existing.country) {
    const used = await env.DB.prepare(
      "SELECT 1 FROM tenants t JOIN leases l ON l.id = t.lease_id WHERE l.property_id = ? LIMIT 1"
    ).bind(id).first();
    if (used) return fieldsWrong(["country"], "The country can't change once the property's lease has tenants.");
  }
  await env.DB.prepare(
    `UPDATE properties SET unit_label = ?, street = ?, city = ?, region = ?, postal_code = ?, country = ?, currency = ?,
     timezone = ? WHERE id = ? AND owner_id = ?`
  ).bind(p.unit_label, p.street, p.city, p.region, p.postal_code, p.country, p.currency, p.timezone, id, ownerId).run();
  return reply({ ok: true, property: { id, ...p } });
}

async function removeProperty(request, env, id) {
  const { stop, ownerId } = await owner(request, env, true);
  if (stop) return stop;
  const existing = await env.DB.prepare("SELECT id FROM properties WHERE id = ? AND owner_id = ?").bind(id, ownerId).first();
  if (!existing) return notFound();
  const leased = await env.DB.prepare("SELECT 1 FROM leases WHERE property_id = ? LIMIT 1").bind(id).first();
  if (leased) return reply({ ok: false, error: "A property with a lease can't be removed." }, 409);
  await env.DB.prepare("DELETE FROM properties WHERE id = ? AND owner_id = ?").bind(id, ownerId).run();
  return reply({ ok: true });
}

/* ---------- Leases ---------- */

// Streams one PDF into storage, then checks it. Gives back { stored: { key, size, name } } or { stop }.
async function storePdf(request, env, ownerId) {
  const size = Number(request.headers.get("Content-Length"));
  if (!(size > 0) || !request.body) return { stop: fieldsWrong(["file"], "Choose the lease PDF.") };
  if (size > MAX_LEASE_BYTES) return { stop: reply({ ok: false, error: "The PDF can be up to 20 MB.", fields: ["file"] }, 413) };
  const recent = await env.DB.prepare(
    "SELECT count(*) AS n FROM lease_files f JOIN leases l ON l.id = f.lease_id WHERE l.owner_id = ? AND f.created_at > ?"
  ).bind(ownerId, hourAgo()).first();
  if (recent.n >= LEASE_UPLOADS_PER_HOUR) return { stop: reply({ ok: false, error: "Too many uploads this hour. Try again later." }, 429) };
  const key = `leases/${ownerId}/${randomToken()}.pdf`;
  const stored = await env.LEASES.put(key, request.body);
  if (!stored || stored.size > MAX_LEASE_BYTES) {
    await env.LEASES.delete(key);
    return { stop: reply({ ok: false, error: "The PDF can be up to 20 MB.", fields: ["file"] }, 413) };
  }
  // A PDF starts with "%PDF-". The name doesn't count: a renamed program or picture is refused (L2).
  const head = await env.LEASES.get(key, { range: { offset: 0, length: 5 } });
  const first = head ? new Uint8Array(await head.arrayBuffer()) : new Uint8Array();
  if (String.fromCharCode(...first) !== "%PDF-") {
    await env.LEASES.delete(key);
    return { stop: reply({ ok: false, error: "Upload the lease as a PDF.", fields: ["file"] }, 415) };
  }
  return { stored: { key, size: stored.size, name: pdfName(request.headers.get("X-File-Name")) } };
}

// Letters, digits, dots, dashes and underscores only, at most 80 characters, ending in .pdf.
function pdfName(raw) {
  let name = "";
  try {
    name = decodeURIComponent(String(raw || ""));
  } catch {
    name = String(raw || "");
  }
  name = name.normalize("NFKD").replace(/[^\w. -]+/g, "").trim().replace(/\s+/g, "-").replace(/^\.+/, "");
  name = name.replace(/\.pdf$/i, "").slice(0, 76);
  return `${name || "lease"}.pdf`;
}

// PUT /api/portal/leases, with the PDF as the body and the details in headers: X-Lease-Start, X-Lease-End (empty for
// month to month), X-Lease-Rent (the total monthly rent), X-Lease-Joint ("1" when every tenant owes the whole rent,
// "0" or absent when each owes only their share) and X-File-Name. Creates a draft lease, version 1 (L1).
async function addLease(request, env) {
  const { stop, ownerId } = await owner(request, env, true);
  if (stop) return stop;
  const h = request.headers;
  const { lease, fields } = checkLeaseDetails(h.get("X-Lease-Start"), h.get("X-Lease-End"), h.get("X-Lease-Rent"));
  if (fields) return fieldsWrong(fields); // checked before the file is stored
  const { stored, stop: bad } = await storePdf(request, env, ownerId);
  if (bad) return bad;
  const joint = h.get("X-Lease-Joint") === "1" ? 1 : 0;
  const row = await env.DB.prepare(
    "INSERT INTO leases (owner_id, start_date, end_date, total_rent_cents, joint) VALUES (?, ?, ?, ?, ?) RETURNING id"
  ).bind(ownerId, lease.start_date, lease.end_date, lease.total_rent_cents, joint).first();
  await env.DB.prepare("INSERT INTO lease_files (lease_id, version, r2_key, file_name, size) VALUES (?, 1, ?, ?, ?)")
    .bind(row.id, stored.key, stored.name, stored.size).run();
  // What was read from this PDF, if the owner let us read it, stays with the lease for the property and tenant steps.
  const readId = Number(h.get("X-Lease-Read"));
  if (Number.isInteger(readId) && readId > 0) {
    await env.DB.prepare("UPDATE lease_reads SET lease_id = ? WHERE id = ? AND owner_id = ? AND lease_id IS NULL")
      .bind(row.id, readId, ownerId).run();
  }
  return reply({ ok: true, lease: { id: row.id, status: "draft", joint: Boolean(joint), ...lease } });
}

/* ---------- Reading a lease ---------- */

// PUT /api/portal/leases/read, with the PDF as the body (Hansen, 2026-12-18). Claude reads the lease, and the answer
// gives back what it found (the dates, the total rent, the address and the tenants) for the owner to check before
// adding the lease. Nothing becomes a lease detail until the owner sends the form. Answers 503 "reading_off" without
// the API key, so the page lets the owner type everything, as before.
async function readLease(request, env) {
  const { stop, ownerId } = await owner(request, env, true);
  if (stop) return stop;
  if (!env.ANTHROPIC_API_KEY) return reply({ ok: false, error: "reading_off" }, 503);
  const size = Number(request.headers.get("Content-Length"));
  if (!(size > 0) || !request.body) return fieldsWrong(["file"], "Choose the lease PDF.");
  if (size > MAX_LEASE_BYTES) return reply({ ok: false, error: "The PDF can be up to 20 MB.", fields: ["file"] }, 413);
  // Readings that never became a lease are deleted after a day: they hold tenants' names.
  await env.DB.prepare("DELETE FROM lease_reads WHERE lease_id IS NULL AND created_at < ?").bind(dayAgo()).run();
  const recent = await env.DB.prepare("SELECT count(*) AS n FROM lease_reads WHERE owner_id = ? AND created_at > ?")
    .bind(ownerId, hourAgo()).first();
  if (recent.n >= LEASE_READS_PER_HOUR) return reply({ ok: false, error: "Too many readings this hour. Type the details in." }, 429);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_LEASE_BYTES) {
    return reply({ ok: false, error: "The PDF can be up to 20 MB.", fields: ["file"] }, 413);
  }
  if (String.fromCharCode(...bytes.subarray(0, 5)) !== "%PDF-") {
    return reply({ ok: false, error: "Upload the lease as a PDF.", fields: ["file"] }, 415);
  }
  // Counted before Claude is asked, so failed readings count toward the hourly limit too.
  const row = await env.DB.prepare("INSERT INTO lease_reads (owner_id) VALUES (?) RETURNING id").bind(ownerId).first();
  const raw = await readLeasePdf(env, bytes);
  if (!raw) return reply({ ok: false, error: "We couldn't read this lease." }, 502);
  const found = cleanReading(raw);
  await env.DB.prepare("UPDATE lease_reads SET found_json = ? WHERE id = ?").bind(JSON.stringify(found), row.id).run();
  return reply({ ok: true, read_id: row.id, found });
}

// What Claude found, held to the same rules as typed details. A value that fails a check is dropped (null), never
// fixed up: the owner types it instead.
export function cleanReading(raw) {
  const r = raw && typeof raw === "object" && raw.is_lease !== false ? raw : {};
  const start = isDate(r.start_date) ? r.start_date : null;
  const end = isDate(r.end_date) && (!start || r.end_date > start) ? r.end_date : null;
  const rent = cents(r.monthly_rent);
  const a = r.address && typeof r.address === "object" ? r.address : {};
  const country = a.country === "CA" || a.country === "US" ? a.country : null;
  const region = text(a.region, 2).toUpperCase();
  const address = {
    unit_label: text(a.unit, 40) || null,
    street: text(a.street, 120) || null,
    city: text(a.city, 80) || null,
    region: country && ZONES[country][region] ? region : null,
    postal_code: country ? postalCode(country, a.postal_code) || null : null,
    country,
  };
  const tenants = (Array.isArray(r.tenants) ? r.tenants : []).slice(0, MAX_FOUND_TENANTS).map((t) => {
    const email = text(t && t.email, 254).toLowerCase();
    return {
      first_name: text(t && t.first_name, 60),
      last_name: text(t && t.last_name, 60),
      email: email && emailShape(email) ? email : null,
    };
  }).filter((t) => t.first_name && t.last_name);
  const due = r.rent_due_day;
  return {
    start_date: start,
    end_date: end,
    month_to_month: r.month_to_month === true && !end,
    total_rent: rent > 0 && rent <= MAX_TOTAL_CENTS ? (rent / 100).toFixed(2) : null,
    rent_due_day: Number.isInteger(due) && due >= 1 && due <= 31 ? due : null,
    joint: typeof r.joint === "boolean" ? r.joint : null,
    address: address.street || address.city || address.postal_code ? address : null,
    tenants,
  };
}

// PUT /api/portal/leases/<id>/file: a new version of the PDF. Earlier versions are kept (L8).
async function replaceLeaseFile(request, env, id) {
  const { stop, ownerId } = await owner(request, env, true);
  if (stop) return stop;
  const lease = await env.DB.prepare("SELECT id FROM leases WHERE id = ? AND owner_id = ?").bind(id, ownerId).first();
  if (!lease) return notFound();
  const { stored, stop: bad } = await storePdf(request, env, ownerId);
  if (bad) return bad;
  const row = await env.DB.prepare(
    `INSERT INTO lease_files (lease_id, version, r2_key, file_name, size)
     VALUES (?, (SELECT coalesce(max(version), 0) + 1 FROM lease_files WHERE lease_id = ?), ?, ?, ?) RETURNING version`
  ).bind(id, id, stored.key, stored.name, stored.size).first();
  return reply({ ok: true, version: row.version });
}

// PATCH /api/portal/leases/<id> { property_id?, start_date?, end_date?, total_rent?, joint? }. Attaches the property
// (the lease stops being a draft), changes the dates (for example, ending a month-to-month lease), the total rent, or
// how the tenants owe the rent (joint: true when every tenant owes the whole rent).
async function editLease(request, env, id) {
  const { stop, ownerId } = await owner(request, env, true);
  if (stop) return stop;
  const lease = await env.DB.prepare("SELECT * FROM leases WHERE id = ? AND owner_id = ?").bind(id, ownerId).first();
  if (!lease) return notFound();
  const body = await readJson(request);
  if (!body) return reply({ ok: false, error: "Send JSON." }, 400);
  const total = "total_rent" in body ? body.total_rent : (lease.total_rent_cents / 100).toFixed(2);
  const end = "end_date" in body ? body.end_date || "" : lease.end_date || "";
  const { lease: next, fields } = checkLeaseDetails(body.start_date || lease.start_date, end, total);
  if (fields) return fieldsWrong(fields);

  let propertyId = lease.property_id;
  if ("property_id" in body && Number(body.property_id) !== lease.property_id) {
    const property = await env.DB.prepare("SELECT id FROM properties WHERE id = ? AND owner_id = ?")
      .bind(Number(body.property_id), ownerId).first();
    if (!property) return fieldsWrong(["property_id"], "Choose one of your properties.");
    const invited = await env.DB.prepare("SELECT 1 FROM tenants WHERE lease_id = ? LIMIT 1").bind(id).first();
    if (invited) return fieldsWrong(["property_id"], "The property can't change once the lease has tenants.");
    propertyId = property.id;
  }
  // One lease at a time on a property: dates may not overlap. Back-to-back leases are fine (L5).
  if (propertyId) {
    const others = (await env.DB.prepare("SELECT start_date, end_date FROM leases WHERE property_id = ? AND id != ?")
      .bind(propertyId, id).all()).results;
    if (others.some((o) => overlaps(o, next))) {
      return fieldsWrong(["start_date", "end_date"], "These dates overlap another lease on this property.");
    }
  }
  const joint = "joint" in body ? (body.joint ? 1 : 0) : lease.joint;
  await env.DB.prepare(
    "UPDATE leases SET property_id = ?, start_date = ?, end_date = ?, total_rent_cents = ?, joint = ? WHERE id = ? AND owner_id = ?"
  ).bind(propertyId, next.start_date, next.end_date, next.total_rent_cents, joint, id, ownerId).run();
  return reply({ ok: true, lease: { id, property_id: propertyId, status: propertyId ? "active" : "draft", joint: Boolean(joint), ...next } });
}

// DELETE /api/portal/leases/<id> (Hansen, 2026-12-18): removes the lease for good, with every version of its PDF, its
// tenants and their invite links. Tenants who joined keep their accounts but lose this lease. The property stays, so a
// new lease can take its place. What was read from the PDF is erased, but the reading itself is kept until the daily
// clean-up, so it still counts toward the hourly limit on readings (each one is a paid call). The lease's invites do
// stop counting toward the hourly invite limit; that's accepted, since only owners Hansen adds can sign in as owners.
async function deleteLease(request, env, id) {
  const { stop, ownerId } = await owner(request, env, true);
  if (stop) return stop;
  const lease = await env.DB.prepare("SELECT id FROM leases WHERE id = ? AND owner_id = ?").bind(id, ownerId).first();
  if (!lease) return notFound();
  const keys = (await env.DB.prepare("SELECT r2_key FROM lease_files WHERE lease_id = ?").bind(id).all()).results
    .map((f) => f.r2_key);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM tenant_invites WHERE tenant_id IN (SELECT id FROM tenants WHERE lease_id = ?)").bind(id),
    env.DB.prepare("DELETE FROM tenants WHERE lease_id = ?").bind(id),
    env.DB.prepare("UPDATE lease_reads SET lease_id = NULL, found_json = NULL WHERE lease_id = ?").bind(id),
    env.DB.prepare("DELETE FROM lease_files WHERE lease_id = ?").bind(id),
    env.DB.prepare("DELETE FROM leases WHERE id = ? AND owner_id = ?").bind(id, ownerId),
  ]);
  try {
    if (keys.length) await env.LEASES.delete(keys);
  } catch {
    console.log("lease delete: a stored PDF couldn't be removed"); // never the key or file name (L10)
  }
  return reply({ ok: true });
}

// GET /api/portal/leases/<id>/file?v=<version>: the lease PDF, for its owner and its own tenants only. Everyone else,
// including a tenant on another lease of the same property, gets "not found" (L7).
async function downloadLease(request, url, env, id) {
  const account = await currentAccount(request, env);
  if (!account) return reply({ ok: false, error: "signed_out" }, 401);
  const allowed = await env.DB.prepare(
    `SELECT l.id FROM leases l WHERE l.id = ? AND (l.owner_id = ? OR EXISTS (
       SELECT 1 FROM tenants t WHERE t.lease_id = l.id AND t.account_id = ? AND t.status = 'active'))`
  ).bind(id, account.owner_id || -1, account.id).first();
  if (!allowed) return notFound();
  const v = Number(url.searchParams.get("v"));
  const file = await env.DB.prepare(
    Number.isInteger(v) && v > 0
      ? "SELECT r2_key, file_name FROM lease_files WHERE lease_id = ? AND version = ?"
      : "SELECT r2_key, file_name FROM lease_files WHERE lease_id = ? ORDER BY version DESC LIMIT 1"
  ).bind(...(Number.isInteger(v) && v > 0 ? [id, v] : [id])).first();
  if (!file) return notFound();
  const object = await env.LEASES.get(file.r2_key);
  if (!object) return notFound();
  return new Response(request.method === "HEAD" ? null : object.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${file.file_name}"`,
      "Content-Length": String(object.size),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

/* ---------- Invites ---------- */

// POST /api/portal/leases/<id>/tenants { first_name, last_name, email, rent }. Invites a tenant onto a lease with
// a property. Inviting the same email again updates the tenant and replaces the old link (C4).
// One tenant's invite details, checked. Gives back { tenant } or { fields } naming each field to fix. wholeRent: on a
// lease where every tenant owes the whole rent, the lease's total, used as each tenant's amount; no share is asked.
function checkTenant(body, wholeRent = null) {
  const b = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const t = {
    first_name: text(b.first_name, 60),
    last_name: text(b.last_name, 60),
    email: text(b.email, 200).toLowerCase(),
    rent_cents: wholeRent ?? cents(b.rent),
  };
  const fields = [];
  if (!t.first_name) fields.push("first_name");
  if (!t.last_name) fields.push("last_name");
  if (!emailShape(t.email)) fields.push("email");
  if (wholeRent == null && !(t.rent_cents > 0 && t.rent_cents <= MAX_SHARE_CENTS)) fields.push("rent");
  return fields.length ? { fields } : { tenant: t };
}

// POST /api/portal/leases/<id>/tenants: invites one tenant { first_name, last_name, email, rent }, or several at once
// { tenants: [...] } (Hansen, 2026-12-18). Every tenant is checked before any invite goes out, so one mistake sends
// nothing. For several, the answer then names each row to fix: rows: [{ index, fields, error }]. On a lease where
// every tenant owes the whole rent, no share is asked: each tenant's amount is the lease's total rent.
async function inviteTenant(request, env, ctx, leaseId) {
  const { stop, ownerId, account } = await owner(request, env, true);
  if (stop) return stop;
  const lease = await env.DB.prepare("SELECT id, property_id, joint, total_rent_cents FROM leases WHERE id = ? AND owner_id = ?")
    .bind(leaseId, ownerId).first();
  if (!lease) return notFound();
  if (!lease.property_id) return reply({ ok: false, error: "Attach the property to the lease first." }, 409);
  const body = await readJson(request);
  if (!body) return reply({ ok: false, error: "Send JSON." }, 400);
  const many = Array.isArray(body.tenants);
  const list = many ? body.tenants : [body];
  if (!list.length || list.length > MAX_INVITES_AT_ONCE) {
    return reply({ ok: false, error: `Invite up to ${MAX_INVITES_AT_ONCE} tenants at a time.` }, 400);
  }
  const checked = list.map((row) => checkTenant(row, lease.joint ? lease.total_rent_cents : null));
  const rows = checked.map((c, index) => ({ index, fields: c.fields || [], error: "" }));
  const emails = new Set();
  for (const [i, { tenant: t }] of checked.entries()) {
    if (!t) continue;
    if (emails.has(t.email)) {
      rows[i].fields.push("email");
      rows[i].error = "This email is already on another row.";
      continue;
    }
    emails.add(t.email);
    const existing = await env.DB.prepare("SELECT status FROM tenants WHERE lease_id = ? AND email = ?")
      .bind(leaseId, t.email).first();
    if (existing && existing.status === "active") {
      rows[i].fields.push("email");
      rows[i].error = "This tenant has already joined the lease.";
    }
  }
  const wrong = rows.filter((r) => r.fields.length);
  if (wrong.length) {
    if (!many) return fieldsWrong(wrong[0].fields, wrong[0].error || undefined);
    return reply({ ok: false, error: "Some details need fixing. No invites were sent.", rows: wrong }, 400);
  }
  if (await tooManyInvites(env, ownerId, list.length)) {
    return reply({ ok: false, error: "Too many invites this hour. Try again later." }, 429);
  }
  const invited = [];
  for (const { tenant: t } of checked) {
    const row = await env.DB.prepare(
      `INSERT INTO tenants (lease_id, first_name, last_name, email, rent_cents) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (lease_id, email) DO UPDATE SET first_name = excluded.first_name, last_name = excluded.last_name,
         rent_cents = excluded.rent_cents, status = 'invited'
       RETURNING id`
    ).bind(leaseId, t.first_name, t.last_name, t.email, t.rent_cents).first();
    await sendInvite(env, ctx, request, row.id, account);
    invited.push({ id: row.id, status: "invited", ...t });
  }
  const shares = lease.joint ? {} : await sharesCheck(env, leaseId);
  return reply({ ok: true, tenant: invited[0], tenants: invited, invite_sent: true, ...shares });
}

// adding: how many invites this request would send.
async function tooManyInvites(env, ownerId, adding = 1) {
  const recent = await env.DB.prepare(
    `SELECT count(*) AS n FROM tenant_invites i JOIN tenants t ON t.id = i.tenant_id JOIN leases l ON l.id = t.lease_id
     WHERE l.owner_id = ? AND i.created_at > ?`
  ).bind(ownerId, hourAgo()).first();
  return recent.n + adding > INVITES_PER_HOUR;
}

// Shares that don't add up to the lease's total are allowed, with a warning (L6).
async function sharesCheck(env, leaseId) {
  const row = await env.DB.prepare(
    `SELECT l.total_rent_cents AS total, coalesce(sum(t.rent_cents), 0) AS shares FROM leases l
     LEFT JOIN tenants t ON t.lease_id = l.id AND t.status != 'cancelled' WHERE l.id = ? GROUP BY l.id`
  ).bind(leaseId).first();
  if (!row || row.shares === row.total) return {};
  return { warning: `The tenants' shares add up to ${money(row.shares)}, and the lease's total rent is ${money(row.total)}.` };
}

const money = (c) => `$${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Cancels the tenant's earlier links, makes a new 7-day link and emails it from accounts@ (G1).
async function sendInvite(env, ctx, request, tenantId, account) {
  const row = await env.DB.prepare(
    `SELECT t.first_name, t.email, t.rent_cents, l.joint, l.total_rent_cents, p.unit_label, p.street, p.city, p.region,
     p.currency, o.first_name AS owner_name
     FROM tenants t JOIN leases l ON l.id = t.lease_id JOIN properties p ON p.id = l.property_id
     JOIN owners o ON o.id = l.owner_id WHERE t.id = ?`
  ).bind(tenantId).first();
  const token = randomToken();
  const now = nowIso();
  await env.DB.batch([
    env.DB.prepare("UPDATE tenant_invites SET cancelled_at = ? WHERE tenant_id = ? AND used_at IS NULL AND cancelled_at IS NULL")
      .bind(now, tenantId),
    env.DB.prepare("INSERT INTO tenant_invites (tenant_id, token_hash, expires_at) VALUES (?, ?, ?)")
      .bind(tenantId, await sha256hex(token), new Date(Date.now() + INVITE_DAYS * 86400000).toISOString()),
  ]);
  const origin = new URL(request.url).origin;
  const place = [row.unit_label, row.street, row.city].filter(Boolean).join(", ");
  const landlord = row.owner_name || "Your landlord";
  ctx.waitUntil(sendEmail(env, {
    from: ACCOUNTS_FROM,
    to: row.email,
    subject: `${tag(env)}${landlord} invited you to Prospect Horizon Properties`,
    text: [
      `Hi ${row.first_name},`,
      "",
      row.joint
        ? `${landlord} set up your lease for ${place} on Prospect Horizon Properties. The rent is ${money(row.total_rent_cents)} ${row.currency} a month, due on the 1st. Every tenant on the lease owes the whole rent.`
        : `${landlord} set up your lease for ${place} on Prospect Horizon Properties. Your share of the rent is ${money(row.rent_cents)} ${row.currency} a month, due on the 1st.`,
      "",
      "Create your account with this link:",
      `${origin}/tenants/invite?t=${token}`,
      "",
      `The link works for ${INVITE_DAYS} days. Sign up with this email address, ${row.email}.`,
      "",
      ...ACCOUNT_SIGNATURE,
    ].join("\n"),
  }).catch((err) => console.error("Invite email failed:", err && err.message)));
  return { invite_sent: true };
}

// POST /api/portal/tenants/<id>/resend: a new link; the old one stops working (C9).
async function resendInvite(request, env, ctx, tenantId) {
  const { stop, ownerId, account } = await owner(request, env, true);
  if (stop) return stop;
  const tenant = await ownedTenant(env, ownerId, tenantId);
  if (!tenant) return notFound();
  if (tenant.status !== "invited") return reply({ ok: false, error: "Only a pending invite can be sent again." }, 409);
  if (await tooManyInvites(env, ownerId)) return reply({ ok: false, error: "Too many invites this hour. Try again later." }, 429);
  return reply({ ok: true, ...(await sendInvite(env, ctx, request, tenantId, account)) });
}

// POST /api/portal/tenants/<id>/cancel: the invite stops working and the tenant is marked cancelled (C9).
async function cancelInvite(request, env, tenantId) {
  const { stop, ownerId } = await owner(request, env, true);
  if (stop) return stop;
  const tenant = await ownedTenant(env, ownerId, tenantId);
  if (!tenant) return notFound();
  if (tenant.status !== "invited") return reply({ ok: false, error: "Only a pending invite can be cancelled." }, 409);
  const now = nowIso();
  await env.DB.batch([
    env.DB.prepare("UPDATE tenants SET status = 'cancelled' WHERE id = ?").bind(tenantId),
    env.DB.prepare("UPDATE tenant_invites SET cancelled_at = ? WHERE tenant_id = ? AND used_at IS NULL AND cancelled_at IS NULL")
      .bind(now, tenantId),
  ]);
  return reply({ ok: true });
}

const ownedTenant = (env, ownerId, tenantId) =>
  env.DB.prepare("SELECT t.id, t.status FROM tenants t JOIN leases l ON l.id = t.lease_id WHERE t.id = ? AND l.owner_id = ?")
    .bind(tenantId, ownerId).first();

// The pending invite for a link's code, or null. Used here and when the tenant signs up (portal.js).
export async function liveInvite(env, token) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  return env.DB.prepare(
    `SELECT i.id, i.tenant_id, t.email, t.first_name FROM tenant_invites i JOIN tenants t ON t.id = i.tenant_id
     WHERE i.token_hash = ? AND i.used_at IS NULL AND i.cancelled_at IS NULL AND i.expires_at > ? AND t.status = 'invited'`
  ).bind(await sha256hex(token), nowIso()).first();
}

export const INVITE_GONE = {
  error: "invite_expired",
  message: "This invite has expired or was already used. Ask your landlord for a new invite.",
};

// POST /api/portal/invite/check { t }: what the sign-up page needs to show for an invite link: the tenant's first
// name and the invited email (filled in and locked, C7). The code travels in the body, never in an address.
async function checkInvite(request, env) {
  if (!sameOrigin(request)) return wrongSite();
  const body = await readJson(request);
  const invite = body && (await liveInvite(env, body.t));
  if (!invite) return reply({ ok: false, ...INVITE_GONE }, 410);
  return reply({ ok: true, email: invite.email, first_name: invite.first_name });
}

/* ---------- Overviews ---------- */

// GET /api/portal/owner: everything the owner page shows.
async function ownerOverview(request, env) {
  const { stop, ownerId } = await owner(request, env, false);
  if (stop) return stop;
  const [properties, leases, files, tenants, reads] = await env.DB.batch([
    env.DB.prepare(
      `SELECT id, unit_label, street, city, region, postal_code, country, currency,
       EXISTS (SELECT 1 FROM leases l WHERE l.property_id = p.id) AS has_lease
       FROM properties p WHERE owner_id = ? ORDER BY id`
    ).bind(ownerId),
    env.DB.prepare("SELECT id, property_id, start_date, end_date, total_rent_cents, joint FROM leases WHERE owner_id = ? ORDER BY start_date DESC, id DESC")
      .bind(ownerId),
    env.DB.prepare(
      `SELECT f.lease_id, f.version, f.file_name, f.size, f.created_at FROM lease_files f JOIN leases l ON l.id = f.lease_id
       WHERE l.owner_id = ? ORDER BY f.version DESC`
    ).bind(ownerId),
    env.DB.prepare(
      `SELECT t.id, t.lease_id, t.first_name, t.last_name, t.email, t.rent_cents, t.status, t.joined_at,
       (SELECT max(i.expires_at) FROM tenant_invites i WHERE i.tenant_id = t.id AND i.used_at IS NULL AND i.cancelled_at IS NULL) AS invite_expires_at
       FROM tenants t JOIN leases l ON l.id = t.lease_id WHERE l.owner_id = ? AND t.status != 'cancelled' ORDER BY t.id`
    ).bind(ownerId),
    env.DB.prepare(
      "SELECT lease_id, found_json FROM lease_reads WHERE owner_id = ? AND lease_id IS NOT NULL AND found_json IS NOT NULL"
    ).bind(ownerId),
  ]);
  const now = nowIso();
  const today = now.slice(0, 10);
  return reply({
    ok: true,
    properties: properties.results.map((p) => ({ ...p, has_lease: Boolean(p.has_lease) })),
    leases: leases.results.map((l) => {
      const mine = tenants.results.filter((t) => t.lease_id === l.id).map((t) => ({
        ...t,
        // An invite whose link has run out shows as expired, so the owner knows to send it again.
        status: t.status === "invited" && !(t.invite_expires_at > now) ? "expired" : t.status,
      }));
      const shares = mine.reduce((sum, t) => sum + t.rent_cents, 0);
      return {
        ...l,
        joint: Boolean(l.joint),
        status: !l.property_id ? "draft" : l.end_date && l.end_date < today ? "ended" : "active",
        files: files.results.filter((f) => f.lease_id === l.id).map(({ lease_id, ...f }) => f),
        tenants: mine,
        shares_cents: shares,
        shares_match: shares === l.total_rent_cents,
        // What was read from the lease PDF (cleaned when it was read), offered in the property and tenant steps.
        found: readingOf(reads.results.find((x) => x.lease_id === l.id)),
      };
    }),
  });
}

const readingOf = (row) => {
  try {
    return row ? JSON.parse(row.found_json) : null;
  } catch {
    return null;
  }
};

// GET /api/portal/tenant: the signed-in tenant's leases. Each shows only the tenant's own share, never a co-tenant's
// name, email or share (C11). The lease's total rent shows only on a joint lease, where every tenant owes all of it;
// on a lease of shares it would give away the co-tenants' shares.
async function tenantOverview(request, env) {
  const account = await currentAccount(request, env);
  if (!account) return reply({ ok: false, error: "signed_out" }, 401);
  const rows = (await env.DB.prepare(
    `SELECT l.id AS lease_id, l.start_date, l.end_date, t.rent_cents, p.unit_label, p.street, p.city, p.region,
     p.postal_code, p.country, p.currency, o.first_name AS landlord, l.joint,
     CASE WHEN l.joint = 1 THEN l.total_rent_cents END AS total_rent_cents,
     (SELECT max(version) FROM lease_files f WHERE f.lease_id = l.id) AS lease_version
     FROM tenants t JOIN leases l ON l.id = t.lease_id JOIN properties p ON p.id = l.property_id
     JOIN owners o ON o.id = l.owner_id WHERE t.account_id = ? AND t.status = 'active' ORDER BY l.start_date DESC`
  ).bind(account.id).all()).results;
  if (!rows.length) return reply({ ok: false, error: "Tenants only." }, 403);
  return reply({ ok: true, email: account.email, leases: rows });
}
