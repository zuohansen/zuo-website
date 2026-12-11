// Prospect Horizon website: serves the pages, receives the contact form, and takes vendors' visit times.
//
// Cloudflare runs this script before every request. Visitors to the old Zuo Property Management addresses are
// sent to the same page on prospecthorizon.properties; everything else that is a file in the site is served
// straight from the files.
//   - The owner contact form posts to /api/contact. Each lead is saved to the database first, then emailed,
//     so a failed email never loses a lead.
//   - The vendors page (/vendors) reads open jobs from /api/jobs and posts to /api/vendors. Each answer is saved
//     first, then emailed, and, when the calendar settings exist, added to Google Calendar as tentative holds.
//
// Settings, set in Cloudflare and never written in this public file:
//   LEAD_TO       the email address that receives new leads and vendor times (a secret)
//   GCAL_SA_KEY   optional: the JSON key of a Google service account, for calendar holds (a secret)
//   GCAL_ID       optional: the ID of the "Prospect Horizon site visits" calendar shared with that account
// Bindings, set in wrangler.jsonc:
//   DB          the database that keeps the leads, the jobs and the vendors' answers
//   LEAD_EMAIL  Cloudflare's email sender, which only sends to addresses confirmed in Email Routing
//   ASSETS      the site's files

import { EmailMessage } from "cloudflare:email";

// Emails go out from the site's own domain, which has Cloudflare Email Routing turned on.
const FROM = "leads@prospecthorizon.properties";

// The business was renamed Prospect Horizon on 2026-12-10. Each old address sends visitors to the same page on
// the new one, and www goes to the main address.
const MOVED = {
  "zuopropertymanagement.com": "prospecthorizon.properties",
  "www.zuopropertymanagement.com": "prospecthorizon.properties",
  "www.prospecthorizon.properties": "prospecthorizon.properties",
  "stag.zuopropertymanagement.com": "stag.prospecthorizon.properties",
};

// Longest value each field may hold, and which fields must be filled.
const LIMITS = {
  first_name: 80, last_name: 80, street: 200, unit: 60, city: 100, state: 40,
  zip: 10, email: 200, phone: 40, units: 4, notes: 2000,
};
const REQUIRED = ["first_name", "last_name", "street", "city", "state", "zip", "email", "phone"];
const UNITS = ["", "1", "2", "3", "4", "5+"];

// Vendors answer a job with their details and the 2-hour windows they could arrive. Jobs live in the database,
// never in this public file. Only a vendor who opens a job's invite link sees its street address.
const VENDOR_LIMITS = {
  business_name: 120, contact_name: 80, phone: 40, email: 200, source: 20, notes: 1000, job: 80, k: 80,
};
const VENDOR_REQUIRED = ["business_name", "contact_name", "phone", "email", "job"];
// Where the vendor heard about the job (Hansen's list, 2026-12-11).
const SOURCES = { "": "not given", thumbtack: "Thumbtack", angi: "Angi", other: "Others" };
const MAX_WINDOWS = 84; // the most windows one vendor can send: 14 days of 6 windows
const HOLD_CAP = 20; // the most calendar holds made for one vendor, earliest first
const DAY_START = 7; // the first window starts at 7 AM, in the job's time zone (Hansen, 2026-12-11)
const DAY_END = 19; // the last window ends by 7 PM: 7–9, 9–11, 11–1, 1–3, 3–5 and 5–7

// Short links for each outreach channel. Each one opens the home page with tags that analytics reads, so you can
// see which channel each visitor came from. To add a channel, add a line here.
const CHANNELS = {
  "/letter": "utm_source=letter&utm_medium=mail",
  "/realtor": "utm_source=realtor&utm_medium=referral",
  "/friend": "utm_source=network&utm_medium=referral",
};

export default {
  async fetch(request, env, ctx) {
    const response = await route(request, env, ctx);
    const path = new URL(request.url).pathname;
    // Staging, the vendors page and the data addresses must never show up in search results.
    if (env.ENVIRONMENT !== "staging" && !/^\/(vendors|api\/)/.test(path)) return response;
    const marked = new Response(response.body, response);
    marked.headers.set("X-Robots-Tag", "noindex, nofollow");
    return marked;
  },
};

async function route(request, env, ctx) {
  const url = new URL(request.url);
  const moved = MOVED[url.hostname];
  if (moved) {
    url.protocol = "https:";
    url.hostname = moved;
    url.port = "";
    // 301 for page visits; 308 keeps a form post a post.
    const status = request.method === "GET" || request.method === "HEAD" ? 301 : 308;
    return Response.redirect(url.toString(), status);
  }
  const channel = CHANNELS[url.pathname.replace(/\/+$/, "").toLowerCase()];
  if (channel) return Response.redirect(`${url.origin}/?${channel}`, 302);
  if (url.pathname.startsWith(RELAY + "/")) return relay(request, url);
  if (url.pathname === "/api/contact") {
    if (request.method !== "POST") return reply({ ok: false, error: "Use POST." }, 405);
    return contact(request, env, ctx);
  }
  if (url.pathname === "/api/jobs") {
    if (request.method !== "GET") return reply({ ok: false, error: "Use GET." }, 405);
    return jobs(request, url, env);
  }
  if (url.pathname === "/api/vendors") {
    if (request.method !== "POST") return reply({ ok: false, error: "Use POST." }, 405);
    return vendorTimes(request, env, ctx);
  }
  return env.ASSETS.fetch(request);
}

// Analytics traffic goes through this site to PostHog, so ad blockers that block posthog.com don't hide visits.
// The page's own files come from PostHog's file host; everything else goes to its data host.
const RELAY = "/relay";

async function relay(request, url) {
  const path = url.pathname.slice(RELAY.length);
  const host = /^\/(static|array)\//.test(path) ? "us-assets.i.posthog.com" : "us.i.posthog.com";
  const headers = new Headers(request.headers);
  headers.delete("cookie");
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) headers.set("X-Forwarded-For", ip);
  return fetch(`https://${host}${path}${url.search}`, {
    method: request.method,
    headers,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
    redirect: "manual",
  });
}

// Checks both forms share. Gives back { stop } with the answer to send right away, or { body } to carry on.
async function guard(request) {
  // Only accept forms sent from this site. A browser can send "null" as the origin, which is no web address.
  const origin = request.headers.get("Origin");
  let fromHere = true;
  if (origin) {
    try {
      fromHere = new URL(origin).host === new URL(request.url).host;
    } catch {
      fromHere = false;
    }
  }
  if (!fromHere) return { stop: reply({ ok: false, error: "Wrong site." }, 403) };

  let body;
  try {
    body = await request.json();
  } catch {
    return { stop: reply({ ok: false, error: "Send the form as JSON." }, 400) };
  }

  // Spam check: people never see the "company_website" box, so only bots fill it in. Bots also tend to
  // submit within a second or two of the page loading. Either way, answer as if it worked and save nothing.
  const elapsed = Number(body.elapsed_ms);
  if (String(body.company_website || "").trim() || !(elapsed >= 3000)) {
    return { stop: reply({ ok: true }) };
  }
  return { body };
}

async function contact(request, env, ctx) {
  const { stop, body } = await guard(request);
  if (stop) return stop;

  const lead = {};
  for (const [name, max] of Object.entries(LIMITS)) {
    lead[name] = String(body[name] ?? "").trim().slice(0, max);
  }

  const problems = REQUIRED.filter((name) => !lead[name]);
  if (lead.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) problems.push("email");
  if (lead.phone && lead.phone.replace(/\D/g, "").length < 10) problems.push("phone");
  if (lead.zip && !/^\d{5}(-\d{4})?$/.test(lead.zip)) problems.push("zip");
  if (!UNITS.includes(lead.units)) problems.push("units");
  if (problems.length) return reply({ ok: false, error: "Some details need fixing.", fields: problems }, 400);

  const saved = await env.DB.prepare(
    `INSERT INTO leads (first_name, last_name, street, unit, city, state, zip, email, phone, units, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`
  ).bind(
    lead.first_name, lead.last_name, lead.street, lead.unit, lead.city, lead.state, lead.zip,
    lead.email, lead.phone, lead.units, lead.notes
  ).first();

  // Email in the background, so the owner sees "Thanks" right away.
  if (env.LEAD_EMAIL && env.LEAD_TO) ctx.waitUntil(notify(env, saved.id, lead));

  return reply({ ok: true });
}

async function notify(env, id, lead) {
  const address = [lead.street, lead.unit, `${lead.city}, ${lead.state} ${lead.zip}`].filter(Boolean).join(", ");
  const text = [
    `New lead #${id} from the website.`,
    "",
    `Name: ${lead.first_name} ${lead.last_name}`,
    `Property: ${address}`,
    `Units: ${lead.units || "not given"}`,
    `Email: ${lead.email}`,
    `Phone: ${lead.phone}`,
    "",
    "Anything else:",
    lead.notes || "(nothing)",
    "",
    "Reply to this email to answer the owner directly.",
  ].join("\n");

  const tag = env.ENVIRONMENT === "staging" ? "[STAGING] " : "";
  const subject = `${tag}New lead: ${lead.first_name} ${lead.last_name}, ${lead.city}, ${lead.state}`;
  const raw = rawEmail(env, { replyTo: lead.email, subject, text, messageId: `lead-${id}` });

  try {
    await env.LEAD_EMAIL.send(new EmailMessage(FROM, env.LEAD_TO, raw));
    await env.DB.prepare("UPDATE leads SET emailed = 1 WHERE id = ?").bind(id).run();
  } catch (err) {
    console.error("Lead email failed", id, err && err.message);
  }
}

// ---------- Vendors ----------

// Open jobs for the vendors page, each with its arrival windows. The street and access notes come only with the
// job whose invite key arrived with the request. The page sends the key in the X-Invite-Key header, so it never
// appears in an address that browsers or analytics record.
async function jobs(request, url, env) {
  const [{ results: open }, { results: tenant }] = await env.DB.batch([
    env.DB.prepare("SELECT * FROM jobs WHERE status = 'open' ORDER BY id"),
    env.DB.prepare(
      "SELECT job_id, start_utc, end_utc FROM job_windows WHERE job_id IN (SELECT id FROM jobs WHERE status = 'open')"
    ),
  ]);
  const wanted = url.searchParams.get("job") || "";
  const key = request.headers.get("X-Invite-Key") || "";
  const now = Date.now();
  return reply({
    ok: true,
    jobs: open.map((job) => {
      const invited = job.slug === wanted && sameKey(key, job.invite_key);
      return {
        slug: job.slug,
        title: job.title,
        trade: job.trade,
        city: job.city,
        state: job.state,
        zip: job.zip,
        zone: zoneName(job.timezone),
        invited,
        street: invited ? job.street : undefined,
        access_notes: invited ? job.access_notes || "" : undefined,
        days: arrivalDays(job, tenant.filter((t) => t.job_id === job.id), 1, job.days_ahead, now),
      };
    }),
  });
}

async function vendorTimes(request, env, ctx) {
  const { stop, body } = await guard(request);
  if (stop) return stop;

  const vendor = {};
  for (const [name, max] of Object.entries(VENDOR_LIMITS)) {
    vendor[name] = String(body[name] ?? "").trim().slice(0, max);
  }
  vendor.source = vendor.source.toLowerCase();

  const problems = VENDOR_REQUIRED.filter((name) => !vendor[name]);
  if (vendor.email && !emailShape(vendor.email)) problems.push("email");
  if (vendor.phone) {
    const phone = usPhone(vendor.phone);
    if (phone) vendor.phone = phone;
    else problems.push("phone");
  }
  if (!Object.hasOwn(SOURCES, vendor.source)) problems.push("source");

  const job = vendor.job
    ? await env.DB.prepare("SELECT * FROM jobs WHERE slug = ? AND status = 'open'").bind(vendor.job).first()
    : null;
  if (vendor.job && !job) problems.push("job");

  // Every window must be one the page offered: a real arrival window for this job, still in the future.
  let picked = [];
  if (job) {
    const { results: tenant } = await env.DB.prepare(
      "SELECT start_utc, end_utc FROM job_windows WHERE job_id = ?"
    ).bind(job.id).all();
    const offered = new Map();
    for (const day of arrivalDays(job, tenant, 0, job.days_ahead + 1, Date.now())) {
      for (const w of day.windows) offered.set(w.start, { ...w, day: day.label });
    }
    // Look at one more than the limit at most, so a huge list costs no extra work and still fails.
    const sent = Array.isArray(body.windows) ? body.windows.slice(0, MAX_WINDOWS + 1) : [];
    const asked = [...new Set(sent.map(String))];
    picked = asked.map((start) => offered.get(start)).filter(Boolean).sort((a, b) => a.start.localeCompare(b.start));
    if (!picked.length || picked.length !== asked.length || asked.length > MAX_WINDOWS) problems.push("windows");
  }
  if (problems.length) return reply({ ok: false, error: "Some details need fixing.", fields: problems }, 400);

  // Last, and only when everything else is right: can the email's domain receive mail at all?
  if (!(await mailDomainOk(vendor.email.slice(vendor.email.lastIndexOf("@") + 1)))) {
    return reply({
      ok: false,
      error: "Some details need fixing.",
      fields: ["email"],
      messages: { email: "We couldn't find a mail server for this email address. Check it for typos." },
    }, 400);
  }

  const invited = sameKey(vendor.k, job.invite_key);
  // One batch runs as one transaction, and the database takes writes one at a time, so max(id) is this answer.
  const results = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO vendor_responses (job_id, business_name, contact_name, phone, email, source, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`
    ).bind(job.id, vendor.business_name, vendor.contact_name, vendor.phone, vendor.email, vendor.source, vendor.notes),
    ...picked.map((w) =>
      env.DB.prepare(
        "INSERT INTO vendor_slots (response_id, start_utc, end_utc) VALUES ((SELECT max(id) FROM vendor_responses), ?, ?)"
      ).bind(w.start, w.end)
    ),
  ]);
  const id = results[0].results[0].id;

  // Email and calendar in the background, so the vendor sees "Thanks" right away.
  if (env.LEAD_EMAIL && env.LEAD_TO) ctx.waitUntil(notifyVendor(env, id, job, vendor, picked, invited));
  if (env.GCAL_SA_KEY && env.GCAL_ID) ctx.waitUntil(holdOnCalendar(env, id, job, vendor, picked));

  return reply({ ok: true });
}

async function notifyVendor(env, id, job, vendor, picked, invited) {
  const where = `${job.city}, ${job.state} ${job.zip}`;
  const address = `${job.street}, ${where}`;
  const text = [
    `${vendor.business_name} sent times for "${job.title}" (${where}).`,
    "",
    `Contact: ${vendor.contact_name}`,
    `Phone: ${vendor.phone}`,
    `Email: ${vendor.email}`,
    `Heard about the job from: ${SOURCES[vendor.source]}`,
    `Opened your invite link: ${invited ? "yes, so they have the address" : "no, so they don't have the address yet"}`,
    "",
    `Times they can arrive (${zoneName(job.timezone)}):`,
    ...picked.map((w) => [
      `- ${w.day}, ${w.label}${w.best ? " (the tenants' preferred time)" : ""}`,
      `  Add to Google Calendar: ${calendarLink(job, vendor, w, address)}`,
    ].join("\n")),
    "",
    "Anything else:",
    vendor.notes || "(nothing)",
    "",
    `Reply to this email to answer ${vendor.contact_name} directly.`,
  ].join("\n");

  const tag = env.ENVIRONMENT === "staging" ? "[STAGING] " : "";
  const subject = `${tag}Vendor times: ${vendor.business_name}, ${job.title}`;
  const raw = rawEmail(env, { replyTo: vendor.email, subject, text, messageId: `vendor-${id}` });

  try {
    await env.LEAD_EMAIL.send(new EmailMessage(FROM, env.LEAD_TO, raw));
    await env.DB.prepare("UPDATE vendor_responses SET emailed = 1 WHERE id = ?").bind(id).run();
  } catch (err) {
    console.error("Vendor email failed", id, err && err.message);
  }
}

// A link that opens Google Calendar with the visit filled in, so one click adds it.
function calendarLink(job, vendor, w, address) {
  const stamp = (iso) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Site visit: ${vendor.business_name} (${job.trade})`,
    dates: `${stamp(w.start)}/${stamp(w.end)}`,
    details: `${vendor.contact_name}, ${vendor.phone}, ${vendor.email}\nJob: ${job.title}`,
    location: address,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

// Adds each window as a tentative hold on the shared Google Calendar, marked free so it doesn't block the day.
// A Google service account signs in with its key; it can't invite people, so the holds have no guests.
async function holdOnCalendar(env, id, job, vendor, picked) {
  try {
    const token = await googleToken(env);
    const calendar = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(env.GCAL_ID)}/events`;
    for (const w of picked.slice(0, HOLD_CAP)) {
      const res = await fetch(calendar, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: `Hold: ${vendor.business_name} · ${job.trade}`,
          description: `${vendor.contact_name}, ${vendor.phone}, ${vendor.email}\nJob: ${job.title}` +
            `${w.best ? "\nThis is the tenants' preferred time." : ""}`,
          location: `${job.street}, ${job.city}, ${job.state} ${job.zip}`,
          start: { dateTime: w.start },
          end: { dateTime: w.end },
          status: "tentative",
          transparency: "transparent",
        }),
      });
      if (!res.ok) {
        console.error("Calendar hold failed", id, res.status);
        continue;
      }
      const event = await res.json();
      await env.DB.prepare("UPDATE vendor_slots SET calendar_event_id = ? WHERE response_id = ? AND start_utc = ?")
        .bind(event.id, id, w.start).run();
    }
  } catch (err) {
    console.error("Calendar holds failed", id, err && err.message);
  }
}

// Trades the service account's key for a one-hour Google access token (a signed JWT, RS256).
async function googleToken(env) {
  const key = JSON.parse(env.GCAL_SA_KEY);
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(base64(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claims = b64url(base64(JSON.stringify({
    iss: key.client_email,
    scope: "https://www.googleapis.com/auth/calendar.events",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })));
  const der = Uint8Array.from(atob(key.private_key.replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));
  const signer = await crypto.subtle.importKey(
    "pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", signer, new TextEncoder().encode(`${head}.${claims}`))
  );
  let bin = "";
  for (const byte of signature) bin += String.fromCharCode(byte);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${head}.${claims}.${b64url(btoa(bin))}`,
    }),
  });
  if (!res.ok) throw new Error(`Google token ${res.status}`);
  return (await res.json()).access_token;
}

// The job's arrival windows from fromDay to toDay days after today, in the job's time zone, Monday to Saturday.
// Times are worked out here, so the page never does time-zone math.
function arrivalDays(job, tenant, fromDay, toDay, now) {
  const tz = job.timezone;
  const today = zoneParts(now, tz);
  const hours = Math.max(1, Number(job.block_hours) || 2);
  const days = [];
  for (let k = fromDay; k <= toDay; k++) {
    const date = new Date(Date.UTC(today.year, today.month - 1, today.day + k, 12));
    if (date.getUTCDay() === 0) continue; // Sunday
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth() + 1;
    const d = date.getUTCDate();
    const windows = [];
    for (let h = DAY_START; h + hours <= DAY_END; h += hours) {
      const start = zonedTime(y, m, d, h, tz);
      if (start <= now) continue;
      const end = start + hours * 3600000;
      windows.push({
        start: new Date(start).toISOString(),
        end: new Date(end).toISOString(),
        label: hourRange(h, h + hours),
        best: tenant.some((t) => Date.parse(t.start_utc) <= start && end <= Date.parse(t.end_utc)),
      });
    }
    if (windows.length) days.push({ date: `${y}-${pad(m)}-${pad(d)}`, label: DAY_LABEL.format(date), windows });
  }
  return days;
}

const DAY_LABEL = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });

// The date and time a clock in the time zone shows at a given moment. Making a clock is slow, so each time zone's
// clock is made once and kept; the free plan allows about 10 ms of work per request.
const CLOCKS = new Map();
function zoneParts(ms, tz) {
  let clock = CLOCKS.get(tz);
  if (!clock) {
    clock = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
    });
    CLOCKS.set(tz, clock);
  }
  const parts = {};
  for (const p of clock.formatToParts(new Date(ms))) parts[p.type] = Number(p.value);
  return parts;
}

// The moment when a clock in the time zone shows hour h on y-m-d. Two passes settle daylight-saving changes.
function zonedTime(y, m, d, h, tz) {
  const wall = Date.UTC(y, m - 1, d, h);
  let t = wall;
  for (let i = 0; i < 2; i++) {
    const p = zoneParts(t, tz);
    t += wall - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  }
  return t;
}

// "Eastern Time" for America/New_York.
function zoneName(tz) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longGeneric" }).formatToParts(new Date());
    return (parts.find((p) => p.type === "timeZoneName") || {}).value || tz;
  } catch {
    return tz;
  }
}

// "8–10 AM", "10 AM–12 PM", "12–2 PM".
function hourRange(a, b) {
  const num = (h) => ((h + 11) % 12) + 1;
  const half = (h) => (h < 12 ? "AM" : "PM");
  return half(a) === half(b) ? `${num(a)}–${num(b)} ${half(b)}` : `${num(a)} ${half(a)}–${num(b)} ${half(b)}`;
}

// Compares an invite key without stopping at the first wrong character, so timing doesn't leak the key.
function sameKey(given, stored) {
  if (!given || !stored || given.length !== stored.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ stored.charCodeAt(i);
  return diff === 0;
}

// An email address with a sensible shape: name@domain.tld, with no spaces, no doubled dots and a real-looking
// ending. vendors.html runs the same check in the browser.
function emailShape(v) {
  if (v.length > 254) return false;
  const at = v.lastIndexOf("@");
  if (at < 1) return false;
  const local = v.slice(0, at);
  const domain = v.slice(at + 1);
  if (local.length > 64 || /^\.|\.$|\.\./.test(local)) return false;
  return /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) &&
    /^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/.test(domain);
}

// Area codes in the North American numbering plan that belong to countries other than the U.S. and Canada:
// the Caribbean and Bermuda (general knowledge). U.S. territories such as Puerto Rico and Guam stay allowed.
const NOT_US_CA = new Set([
  "242", "246", "264", "268", "284", "345", "441", "473", "649", "658", "664",
  "721", "758", "767", "784", "809", "829", "849", "868", "869", "876",
]);

// A U.S. or Canadian phone number, written as "(404) 555-0123", or "" if it isn't one. It takes 10 digits, or 11
// starting with 1, with the usual spaces, dots, dashes and brackets. Area and exchange codes start with 2–9, and
// service codes like 911 are refused. vendors.html runs the same check in the browser.
function usPhone(raw) {
  const s = String(raw || "").trim();
  if (!/^\+?[\d\s().-]+$/.test(s)) return "";
  let d = s.replace(/\D/g, "");
  if (s.startsWith("+") && !(d.length === 11 && d[0] === "1")) return "";
  if (d.length === 11 && d[0] === "1") d = d.slice(1);
  if (d.length !== 10) return "";
  const area = d.slice(0, 3);
  const exchange = d.slice(3, 6);
  if (!/^[2-9][0-8]\d$/.test(area) || /^[2-9]11$/.test(area) || NOT_US_CA.has(area)) return "";
  if (!/^[2-9]\d\d$/.test(exchange) || /^[2-9]11$/.test(exchange)) return "";
  return `(${area}) ${exchange}-${d.slice(6)}`;
}

// Asks Cloudflare's public DNS whether an email domain can receive mail: a mail (MX) record, or else an address
// (A) record. A domain that publishes "0 ." says it takes no mail. If DNS can't be reached in time, the check
// passes, so a slow lookup never blocks a vendor.
async function mailDomainOk(domain) {
  const ask = async (type) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    try {
      const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`, {
        headers: { Accept: "application/dns-json" },
        signal: controller.signal,
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
  const mx = await ask("MX");
  if (!mx) return true;
  if (mx.Status === 3) return false; // the domain doesn't exist
  const servers = (mx.Answer || []).filter((r) => r.type === 15).map((r) => String(r.data).trim());
  if (servers.length) return !servers.every((r) => /^0\s+\.$/.test(r));
  const a = await ask("A");
  if (!a) return true;
  return (a.Answer || []).some((r) => r.type === 1);
}

// ---------- Shared helpers ----------

function rawEmail(env, { replyTo, subject, text, messageId }) {
  return [
    `From: Prospect Horizon website <${FROM}>`,
    `To: <${env.LEAD_TO}>`,
    `Reply-To: <${replyTo}>`,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${messageId}-${Date.now()}@prospecthorizon.properties>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    base64(text).replace(/.{76}/g, "$&\r\n"),
  ].join("\r\n");
}

// Header text with accents or other non-English letters must be encoded, and line breaks removed.
function encodeHeader(s) {
  const clean = s.replace(/[\r\n]+/g, " ");
  return /^[\x20-\x7e]*$/.test(clean) ? clean : `=?UTF-8?B?${base64(clean)}?=`;
}

function base64(s) {
  let bin = "";
  for (const byte of new TextEncoder().encode(s)) bin += String.fromCharCode(byte);
  return btoa(bin);
}

const b64url = (b64) => b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const pad = (n) => String(n).padStart(2, "0");

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
