// Prospect Horizon website: serves the pages, receives the contact form, and takes vendors' visit times.
//
// Cloudflare runs this script before every request. Visitors to the old Zuo Property Management addresses are
// sent to the same page on prospecthorizon.properties; everything else that is a file in the site is served
// straight from the files.
//   - The owner contact form posts to /api/contact. Each lead is saved to the database first, then emailed,
//     so a failed email never loses a lead.
//   - The vendors page (/vendors) reads open jobs from /api/jobs and posts to /api/vendors. Each answer is saved
//     first, then emailed, and, when the calendar settings exist, added to Google Calendar as tentative holds.
//   - Each vendor who sends times gets an email with their times. Hansen's email has a private "Confirm a visit"
//     link: he picks one of the vendor's times, and the vendor is emailed the visit, the address and a sign-in
//     link to their vendor page (/vendors/account), where they upload their estimate after the visit. There are
//     no passwords (see "Vendor accounts" below).
//
// Settings, set in Cloudflare and never written in this public file:
//   LEAD_TO         the email address that receives new leads, vendor times and estimates (a secret)
//   RESEND_API_KEY  the key for Resend, which emails vendors (a secret). Without it, vendor emails go to the log.
//   GCAL_SA_KEY     optional: the JSON key of a Google service account, for calendar holds (a secret)
//   GCAL_ID         optional: the ID of the "Prospect Horizon site visits" calendar shared with that account
//   FIREBASE_SA_KEY the JSON key of the Firebase sign-in service account, for the tenant portal (a secret; see portal.js)
//   GOOGLE_PLACES_KEY optional: a Places API (New) key, for address suggestions on the contact form (a secret; see address.js)
//   ANTHROPIC_API_KEY optional: a Claude API key, for reading lease PDFs on the owner page (a secret; see leaseReader.js)
// Bindings, set in wrangler.jsonc:
//   DB          the database that keeps the leads, the jobs, the vendors and their answers
//   LEAD_EMAIL  Cloudflare's email sender, which only sends to addresses confirmed in Email Routing
//   ESTIMATES   the file storage (R2) for vendors' estimates
//   ASSETS      the site's files

import { EmailMessage } from "cloudflare:email";
import {
  ACCOUNTS_FROM, ACCOUNT_SIGNATURE, sameOrigin, guard, emailShape, hourAgo, tag, randomToken, sha256hex, sendEmail,
  googleToken, base64, reply,
} from "./lib.js";
import { portalRoute } from "./portal.js";
import { addressRoute } from "./address.js";
import { LOCALIZED_PAGES, PREFIXED_LOCALES } from "../app/i18n/pages.ts";

// Emails go out from the site's own domain, which has Cloudflare Email Routing turned on.
const FROM = "leads@prospecthorizon.properties";
// Hansen's notices about vendors (their times and their estimates) come from this address (Hansen, 2026-12-11).
const VENDOR_NOTICE_FROM = "vendors@prospecthorizon.properties";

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

// Old page addresses that people may have saved or been sent, and where those pages live now (2026-12-15, after
// the site moved to React). Each one answers 301 to the new address, keeping the query string.
const OLD_PAGES = {
  "/vendor-sign-in": "/vendors/sign-in",
  "/vendor-sign-in.html": "/vendors/sign-in",
  "/vendor-account": "/vendors/account",
  "/vendor-account.html": "/vendors/account",
  "/owners.html": "/owners",
  "/tenants.html": "/tenants",
  "/account-action.html": "/account/action",
};

// What search engines and AI crawlers may read. Every crawler, AI answer engines included (ChatGPT, Claude, Perplexity,
// Google), may read every page except the data addresses and the analytics relay. The private pages (vendors, portal)
// stay readable on purpose: they answer "noindex" (see fetch below), and a crawler has to load a page to see that. A
// page blocked here could still be listed, by its address alone, if another site links to it.
// Staging blocks everything: many AI crawlers obey robots.txt but ignore the "noindex" header.
// The pages search engines may list are in public/sitemap.xml.
const ROBOTS = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /relay/

Sitemap: https://prospecthorizon.properties/sitemap.xml
`;
const ROBOTS_STAGING = `User-agent: *
Disallow: /
`;

// ---------- Languages (the site is built in English, Chinese under /zh and Spanish under /es) ----------

// The cookie the language switch sets (app/components/LanguageSwitch.tsx): "en", "zh" or "es".
const LANG_COOKIE = "ph_lang";
const LANGUAGE_NAMES = { en: "English", zh: "Chinese", es: "Spanish" };
// The addresses (in English) of every translated page (only the home page), and the /zh or /es at the start of an address.
const TRANSLATED = new Set(LOCALIZED_PAGES);
const LOCALE_PREFIX = new RegExp(`^/(${PREFIXED_LOCALES.join("|")})(/.*)?$`);

// The language the visitor chose with the switch, or null.
function cookieLanguage(request) {
  const m = (request.headers.get("Cookie") || "").match(new RegExp(`(?:^|;\\s*)${LANG_COOKIE}=(en|zh|es)(?:;|$)`));
  return m ? m[1] : null;
}

// The first language the browser asks for that the site has, by q-value ("zh-CN,zh;q=0.9,en;q=0.8" is Chinese;
// "fr,es;q=0.5" is Spanish; "fr" alone is English). Chinese in any form (zh-TW too) gets the Simplified Chinese pages.
// With no Accept-Language, or none we have, English.
function acceptedLanguage(request) {
  const ranked = (request.headers.get("Accept-Language") || "")
    .split(",")
    .map((part, order) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { tag: tag.trim(), q: q === undefined ? 1 : Number(q.slice(2)), order };
    })
    .filter((l) => l.tag && l.q > 0)
    .sort((a, b) => b.q - a.q || a.order - b.order);
  for (const { tag } of ranked) {
    if (/^zh(-|$)/.test(tag)) return "zh";
    if (/^es(-|$)/.test(tag)) return "es";
    if (/^en(-|$)/.test(tag)) return "en";
  }
  return "en";
}

// A visitor who opens an English page in a browser, and who chose Chinese or Spanish with the switch (the cookie) or
// whose browser asks for one of them, is sent to that language's home page, with the same query. Only the home page
// qualifies: never the vendor and portal pages, /api, files, /reference or an address that already has a language.
// Search engines ask for no language, so they get English. The answer depends on the visitor, so it is never cached.
function chooseLanguage(request, url) {
  if (request.method !== "GET" || !(request.headers.get("Accept") || "").includes("text/html")) return null;
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  if (!TRANSLATED.has(path)) return null;
  const language = cookieLanguage(request) || acceptedLanguage(request);
  if (language === "en") return null;
  const target = path === "/" ? `/${language}` : `/${language}${path}`;
  return new Response(null, {
    status: 302,
    headers: { Location: target + url.search, Vary: "Accept-Language, Cookie", "Cache-Control": "private, no-store" },
  });
}

// An address in a language: "/vendors" is "/zh/vendors", "/" is "/zh". English stays as it is.
const inLanguage = (path, language) => (language === "en" ? path : path === "/" ? `/${language}` : `/${language}${path}`);

// A request for an address under /zh or /es: the built home page (/zh, /es), and, for anything else, that language's
// page-not-found page, with status 404. Only the home page is translated; /zh/vendors and the rest don't exist.
function languagePage(request, url, env, language, rest) {
  if (url.pathname.length > 3 && url.pathname.endsWith("/")) return Response.redirect(`${url.origin}${url.pathname.replace(/\/+$/, "")}${url.search}`, 301);
  if (TRANSLATED.has(rest)) return page(request, url, env, url.pathname);
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return notFoundPage(request, url, env, language);
}

// The build's files in /assets/ have a fingerprint of their contents in their names, so a changed file always gets a
// new name. Browsers may keep them for a year without asking again.
const IMMUTABLE = "public, max-age=31536000, immutable";
// The self-hosted fonts keep fixed names (no fingerprint), so they are cached for 30 days rather than for good.
const FONTS = "public, max-age=2592000";

export default {
  async fetch(request, env, ctx) {
    let response = await route(request, env, ctx);
    const path = new URL(request.url).pathname;
    if (path.startsWith("/assets/") && (response.ok || response.status === 304)) {
      response = new Response(response.body, response);
      response.headers.set("Cache-Control", IMMUTABLE);
    } else if (path.startsWith("/fonts/") && (response.ok || response.status === 304)) {
      response = new Response(response.body, response);
      response.headers.set("Cache-Control", FONTS);
    }
    // Staging, the vendors and portal pages, the data addresses and the estimate files must never show up in search
    // results.
    if (env.ENVIRONMENT !== "staging" && !/^\/(vendors|vendor-|api\/|estimates\/|visits\/|owners|tenants|account|__\/)/.test(path)) return response;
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
  // The design reference page is for staging and local work only (ENVIRONMENT "staging"); the real site answers 404.
  // Covers /reference, /reference/, /reference.html and its data file.
  if (env.ENVIRONMENT !== "staging" && /^\/reference(\/|\.|$)/i.test(url.pathname)) {
    return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }
  if (url.pathname === "/robots.txt") {
    return new Response(env.ENVIRONMENT === "staging" ? ROBOTS_STAGING : ROBOTS, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
    });
  }
  const channel = CHANNELS[url.pathname.replace(/\/+$/, "").toLowerCase()];
  if (channel) return Response.redirect(`${url.origin}/?${channel}`, 302);
  const language = chooseLanguage(request, url);
  if (language) return language;
  const prefixed = url.pathname.match(LOCALE_PREFIX);
  if (prefixed) return languagePage(request, url, env, prefixed[1], (prefixed[2] || "/").replace(/(.)\/+$/, "$1"));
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

  // Address suggestions for the contact form (address.js).
  const address = addressRoute(request, url, env);
  if (address) return address;

  // The tenant portal: /owners, /tenants, /account/action and /api/portal/ (portal.js).
  const portal = portalRoute(request, url, env, ctx);
  if (portal) return portal;

  // Vendor accounts.
  if (url.pathname === "/vendors/sign-in") return page(request, url, env, "/vendors/sign-in");
  if (url.pathname === "/vendors/account") return page(request, url, env, "/vendors/account");
  if (url.pathname === "/vendors/continue") return continuePage(url, env);
  const vendorApi = {
    "/api/vendor/sign-in": ["POST", () => vendorSignIn(request, env, ctx)],
    "/api/vendor/session": ["POST", () => vendorSession(request, env)],
    "/api/vendor/me": ["GET", () => vendorMe(request, env)],
    "/api/vendor/estimates": ["PUT", () => uploadEstimate(request, url, env)],
    "/api/vendor/estimates/notify": ["POST", () => notifyEstimates(request, env, ctx)],
    "/api/vendor/sign-out": ["POST", () => vendorSignOut(request, env)],
  }[url.pathname];
  if (vendorApi) {
    if (request.method !== vendorApi[0]) return reply({ ok: false, error: `Use ${vendorApi[0]}.` }, 405);
    return vendorApi[1]();
  }
  if (url.pathname === "/visits/confirm") {
    if (request.method !== "GET" && request.method !== "HEAD") return reply({ ok: false, error: "Use GET." }, 405);
    return visitConfirmPage(url, env);
  }
  if (url.pathname === "/api/visits/confirm") {
    if (request.method !== "POST") return reply({ ok: false, error: "Use POST." }, 405);
    return confirmVisit(request, env);
  }
  const file = url.pathname.match(/^\/estimates\/(\d+)\/([A-Za-z0-9_-]{20,100})$/);
  if (file && request.method === "GET") return downloadEstimate(env, Number(file[1]), file[2]);

  const newPage = OLD_PAGES[url.pathname];
  if (newPage) return Response.redirect(`${url.origin}${newPage}${url.search}`, 301);

  // The page-not-found page also answers its own address, so /404 isn't a 200.
  if (url.pathname === "/404") return notFoundPage(request, url, env);

  const found = await env.ASSETS.fetch(request);
  if (found.status !== 404) return found;
  // An unknown address under /api/ answers in JSON like every other API answer. Missing files keep the plain 404. Any
  // other unknown address gets the page-not-found page.
  if (/^\/api(\/|$)/.test(url.pathname)) return reply({ ok: false, error: "Not found." }, 404);
  if (/^\/(assets|fonts)\//.test(url.pathname) || (request.method !== "GET" && request.method !== "HEAD")) return found;
  return notFoundPage(request, url, env);
}

// The built page-not-found page (app/routes/not-found.tsx, prerendered at /404), with status 404.
async function notFoundPage(request, url, env, language = "en") {
  const built = await env.ASSETS.fetch(new Request(new URL(inLanguage("/404", language), url), { method: request.method === "HEAD" ? "HEAD" : "GET" }));
  if (!built.ok) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const headers = new Headers(built.headers);
  headers.set("Cache-Control", "no-store");
  return new Response(built.body, { status: 404, headers });
}

// Serves one of the built pages, answering only page visits (GET and HEAD).
function page(request, url, env, path) {
  if (request.method !== "GET" && request.method !== "HEAD") return reply({ ok: false, error: "Use GET." }, 405);
  return env.ASSETS.fetch(new Request(new URL(path, url), request));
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
  // The language of the page the form was on. It goes only into the email Hansen receives, never into the database.
  const language = Object.hasOwn(LANGUAGE_NAMES, body.locale) ? body.locale : "en";

  const saved = await env.DB.prepare(
    `INSERT INTO leads (first_name, last_name, street, unit, city, state, zip, email, phone, units, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`
  ).bind(
    lead.first_name, lead.last_name, lead.street, lead.unit, lead.city, lead.state, lead.zip,
    lead.email, lead.phone, lead.units, lead.notes
  ).first();

  // Email in the background, so the owner sees "Thanks" right away.
  if (env.LEAD_EMAIL && env.LEAD_TO) ctx.waitUntil(notify(env, saved.id, lead, language));

  return reply({ ok: true });
}

async function notify(env, id, lead, language = "en") {
  const address = [lead.street, lead.unit, `${lead.city}, ${lead.state} ${lead.zip}`].filter(Boolean).join(", ");
  const text = [
    `New lead #${id} from the website.`,
    "",
    `Name: ${lead.first_name} ${lead.last_name}`,
    `Property: ${address}`,
    `Units: ${lead.units || "not given"}`,
    `Email: ${lead.email}`,
    `Phone: ${lead.phone}`,
    `Language: ${LANGUAGE_NAMES[language]}`,
    "",
    "Anything else:",
    lead.notes || "(nothing)",
    "",
    "Reply to this email to answer the landlord directly.",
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
  const origin = new URL(request.url).origin;
  if (env.LEAD_EMAIL && env.LEAD_TO) ctx.waitUntil(notifyVendor(env, id, job, vendor, picked, invited, origin));
  if (env.GCAL_SA_KEY && env.GCAL_ID) ctx.waitUntil(holdOnCalendar(env, id, job, vendor, picked));
  ctx.waitUntil(welcomeVendor(env, job, vendor, picked));

  return reply({ ok: true });
}

async function notifyVendor(env, id, job, vendor, picked, invited, origin) {
  const where = `${job.city}, ${job.state} ${job.zip}`;
  const address = `${job.street}, ${where}`;
  // A private link for Hansen to confirm one of these times. Only its hash is stored.
  let confirm = "(the confirm link couldn't be made; see the Worker's log)";
  try {
    const token = randomToken();
    await env.DB.prepare("INSERT INTO visit_links (response_id, token_hash, expires_at) VALUES (?, ?, ?)")
      .bind(id, await sha256hex(token), new Date(Date.now() + CONFIRM_LINK_DAYS * 86400000).toISOString()).run();
    confirm = `${origin}/visits/confirm?t=${token}`;
  } catch (err) {
    console.error("Confirm link failed", id, err && err.message);
  }
  const text = [
    `${vendor.business_name} sent times for "${job.title}" (${where}).`,
    "",
    `Contact: ${vendor.contact_name}`,
    `Phone: ${vendor.phone}`,
    `Email: ${vendor.email}`,
    `Heard about the job from: ${SOURCES[vendor.source]}`,
    `Opened your invite link: ${invited ? "yes, so they have the address" : "no, so they don't have the address yet"}`,
    "",
    `Confirm a visit: choose one of their times, and ${vendor.contact_name} gets an email with the time, the address and`,
    "a link to upload their quote after the visit. This link is private; don't forward it.",
    confirm,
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
  const raw = rawEmail(env, { from: VENDOR_NOTICE_FROM, replyTo: vendor.email, subject, text, messageId: `vendor-${id}` });

  try {
    await env.LEAD_EMAIL.send(new EmailMessage(VENDOR_NOTICE_FROM, env.LEAD_TO, raw));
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
    text: `On-site visit: ${vendor.business_name} (${job.trade})`,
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
    const token = await googleToken(env.GCAL_SA_KEY, "https://www.googleapis.com/auth/calendar.events");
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

// The job's arrival windows from fromDay to toDay days after today, in the job's time zone, every day of the week
// (Sundays too, Hansen, 2026-12-11).
// Times are worked out here, so the page never does time-zone math.
function arrivalDays(job, tenant, fromDay, toDay, now) {
  const tz = job.timezone;
  const today = zoneParts(now, tz);
  const hours = Math.max(1, Number(job.block_hours) || 2);
  const days = [];
  for (let k = fromDay; k <= toDay; k++) {
    const date = new Date(Date.UTC(today.year, today.month - 1, today.day + k, 12));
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

// ---------- Vendor accounts: sign-in links, the vendor page and estimate uploads ----------
//
// Vendors never get a password. When they send times, or ask on /vendors/sign-in, we email them a link. The link
// opens a "Continue" page, and only that page's button signs them in, so email apps that open links to check them
// can't use the link up. Links and sessions are random; only their SHA-256 hashes are stored, so a copy of the
// database can't sign anyone in. A vendor sees only the jobs they sent times for, linked by their email address.

// Emails to vendors come from Hansen (his words, 2026-12-11), and replies go to the same address.
const VENDOR_FROM = "Hansen at Prospect Horizon Properties <hansen@prospecthorizon.properties>";
// Emails a vendor: from hansen@ unless the message names another sender (sign-in links come from accounts@).
const sendVendorEmail = (env, message) => sendEmail(env, { from: VENDOR_FROM, ...message });
const SESSION_COOKIE = "ph_vendor";
const SESSION_DAYS = 30;
const AFTER_VISIT_DAYS = 7; // the link in the visit confirmation works until this many days after the visit
const SIGN_IN_LINK_MINUTES = 30; // links asked for on /vendors/sign-in
const LINKS_PER_HOUR = 3; // the most sign-in links, or emails with their times, one vendor gets in an hour
const CONFIRM_LINK_DAYS = 30; // Hansen's "Confirm a visit" link
const NOTE_MAX = 1000; // characters in Hansen's note to the vendor
const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB per file
const MAX_FILES = 5; // files per upload
const UPLOADS_PER_HOUR = 20; // files per vendor and job in an hour

// Saves or updates the vendor (one per email address), and emails them a copy of their times. The upload and the
// sign-in link wait for the visit confirmation (Hansen, 2026-12-11).
async function welcomeVendor(env, job, vendor, picked) {
  try {
    await vendorFor(env, vendor);
    // At most LINKS_PER_HOUR of these an hour per address, so the form can't be used to flood someone's inbox.
    const recent = await env.DB.prepare("SELECT count(*) AS n FROM vendor_responses WHERE lower(email) = ? AND created_at > ?")
      .bind(vendor.email.toLowerCase(), hourAgo()).first();
    if (recent.n > LINKS_PER_HOUR) return;
    const lines = [
      `Hi ${firstName(vendor.contact_name)},`,
      "",
      `Thanks for sending your times for "${job.title}" in ${job.city}, ${job.state}. We'll check them against the ` +
        "tenants' schedule and email you to confirm one visit.",
      "",
      `The times you can arrive (${zoneName(job.timezone)}):`,
      ...picked.map((w) => `- ${w.day}, ${w.label}`),
      "",
      "To change your times, send them again on the vendors page. We'll use the latest ones.",
      "",
      ...SIGNATURE,
    ];
    await sendVendorEmail(env, {
      to: vendor.email,
      subject: `${tag(env)}We have your times: ${job.title}, ${job.city}`,
      text: lines.join("\n"),
    });
  } catch (err) {
    console.error("Vendor welcome failed", err && err.message);
  }
}

// Emails say "Text" for the business line, which an AI agent watches (Hansen, 2026-12-14). The site says "Text or call", with a text-message link (Hansen, 2026-12-14).
const SIGNATURE = ["Hansen", "Prospect Horizon Properties", "Text (470) 470-4669"];
const firstName = (name) => String(name).trim().split(/\s+/)[0];

// GET /visits/confirm?t=... Hansen's private page: one of the vendor's times to pick, and a button. Nothing changes
// until the button is pressed, so email apps that open links to check them can't confirm a visit. The link is
// checked here first; the page itself is built ahead of time (app/routes/visit-confirm.tsx) and gets its data in
// the HTML (see shellPage).
async function visitConfirmPage(url, env) {
  const t = url.searchParams.get("t") || "";
  const found = /^[A-Za-z0-9_-]{20,100}$/.test(t) && await confirmTarget(env, t);
  if (!found) return confirmView(url, env, "This link doesn't work", { view: "invalid" }, 404);
  const { answer, slots, visit, best } = found;
  return confirmView(url, env, "Confirm a visit", {
    view: "pick",
    t,
    business: answer.business_name,
    contact: answer.contact_name,
    job: answer.title,
    city: answer.city,
    state: answer.state,
    zone: zoneName(answer.timezone),
    options: slots.map((sl) => ({
      start: sl.start_utc,
      label: `${windowLabel(sl.start_utc, answer.timezone)}${best(sl) ? " (the tenants' preferred time)" : ""}`,
    })),
    // The confirmed time is picked when there is one; otherwise the first time.
    selected: (visit ? visit.start_utc : slots[0]?.start_utc) || "",
    confirmed: visit ? windowLabel(visit.start_utc, answer.timezone) : "",
    maxNote: NOTE_MAX,
  });
}

// The /visits/confirm page with one of its views: the picker, or an answer to its button.
const confirmView = (url, env, title, data, status) => shellPage(url, env, "/visits/confirm", title, data, status);

// The answer behind a confirm link, its times, any confirmed visit, and a test for the tenants' preferred times.
async function confirmTarget(env, t) {
  const answer = await env.DB.prepare(
    `SELECT r.id, r.business_name, r.contact_name, r.phone, r.email, j.id AS job_id, j.title, j.street, j.city, j.state,
       j.zip, j.access_notes, j.estimate_request, j.timezone FROM visit_links l JOIN vendor_responses r ON r.id = l.response_id
     JOIN jobs j ON j.id = r.job_id WHERE l.token_hash = ? AND l.expires_at > ?`
  ).bind(await sha256hex(t), new Date().toISOString()).first();
  if (!answer) return null;
  const [{ results: slots }, { results: tenant }, { results: visits }] = await env.DB.batch([
    env.DB.prepare("SELECT start_utc, end_utc FROM vendor_slots WHERE response_id = ? ORDER BY start_utc").bind(answer.id),
    env.DB.prepare("SELECT start_utc, end_utc FROM job_windows WHERE job_id = ?").bind(answer.job_id),
    env.DB.prepare("SELECT start_utc, end_utc FROM visits WHERE response_id = ?").bind(answer.id),
  ]);
  const best = (sl) => tenant.some((w) => Date.parse(w.start_utc) <= Date.parse(sl.start_utc) && Date.parse(sl.end_utc) <= Date.parse(w.end_utc));
  return { answer, slots, visit: visits[0] || null, best };
}

// POST /api/visits/confirm: saves the visit, then emails the vendor the time, the address, the access notes and a
// sign-in link that works until AFTER_VISIT_DAYS days after the visit.
async function confirmVisit(request, env) {
  const url = new URL(request.url);
  if (!sameOrigin(request)) return confirmView(url, env, "This link doesn't work", { view: "wrong-site" }, 403);
  let form;
  try {
    form = await request.formData();
  } catch {
    form = new FormData();
  }
  const t = String(form.get("t") || "");
  const start = String(form.get("start") || "");
  // Hansen's optional note to the vendor (2026-12-14), printed in the email as its own paragraph.
  const note = String(form.get("comment") || "").replace(/\r\n?/g, "\n").trim().slice(0, NOTE_MAX);
  const found = /^[A-Za-z0-9_-]{20,100}$/.test(t) && await confirmTarget(env, t);
  if (!found) return confirmView(url, env, "This link doesn't work", { view: "invalid" }, 404);
  const { answer, slots } = found;
  const slot = slots.find((sl) => sl.start_utc === start);
  if (!slot) return confirmView(url, env, "Choose a time", { view: "pick-time", t }, 400);

  await env.DB.prepare(
    `INSERT INTO visits (response_id, job_id, start_utc, end_utc) VALUES (?, ?, ?, ?)
     ON CONFLICT(response_id) DO UPDATE SET start_utc = excluded.start_utc, end_utc = excluded.end_utc,
       confirmed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`
  ).bind(answer.id, answer.job_id, slot.start_utc, slot.end_utc).run();

  const origin = url.origin;
  const vendorId = await vendorFor(env, answer);
  const lifetime = Math.max(Date.parse(slot.end_utc) - Date.now(), 0) + AFTER_VISIT_DAYS * 86400000;
  const link = await newSignInLink(env, origin, vendorId, lifetime, false);
  const when = windowLabel(slot.start_utc, answer.timezone);
  const lines = [
    `Hi ${firstName(answer.contact_name)},`,
    "",
    `Your visit for "${answer.title}" is confirmed.`,
    "",
    ...(note ? [note, ""] : []),
    `When: ${when} (${zoneName(answer.timezone)}). Please arrive within that window.`,
    `Where: ${answer.street}, ${answer.city}, ${answer.state} ${answer.zip}`,
  ];
  if (answer.access_notes) lines.push(`Access: ${answer.access_notes}`);
  lines.push(
    "",
    "After the visit, upload your written, itemized quote on your vendor page:",
    link,
    "",
    `This link works once, until ${AFTER_VISIT_DAYS} days after the visit. After that, get a new one at ` +
      `${origin}/vendors/sign-in with this email address.`,
    ""
  );
  // What the owner asked every roofer for in the first message (the job's estimate_request), so it travels with
  // the upload link (Hansen, 2026-12-14).
  if (answer.estimate_request) lines.push("With your quote, please include:", answer.estimate_request, "");
  lines.push(
    "If you can't make it, reply to this email, or text me at the number below.",
    "",
    ...SIGNATURE
  );
  const sent = await sendVendorEmail(env, {
    to: answer.email,
    subject: `${tag(env)}Visit confirmed: ${answer.title}, ${when}`,
    text: lines.join("\n"),
  });
  const zone = zoneName(answer.timezone);
  return sent
    ? confirmView(url, env, "Visit confirmed", {
      view: "done", business: answer.business_name, when, zone, contact: answer.contact_name, note: Boolean(note),
    })
    : confirmView(url, env, "Email not sent", {
      view: "not-sent", when, contact: answer.contact_name, phone: answer.phone,
    }, 502);
}

async function vendorFor(env, details) {
  const row = await env.DB.prepare(
    `INSERT INTO vendors (email, business_name, contact_name, phone) VALUES (?, ?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET business_name = excluded.business_name,
       contact_name = excluded.contact_name, phone = excluded.phone
     RETURNING id`
  ).bind(details.email.toLowerCase(), details.business_name, details.contact_name, details.phone).first();
  return row.id;
}

// A new one-time sign-in link, or "" when the vendor already had LINKS_PER_HOUR links in the last hour. Links in a
// visit confirmation (capped = false) come from Hansen's own action, so they skip the hourly cap.
async function newSignInLink(env, origin, vendorId, lifetimeMs, capped = true) {
  if (capped) {
    const recent = await env.DB.prepare("SELECT count(*) AS n FROM vendor_links WHERE vendor_id = ? AND created_at > ?")
      .bind(vendorId, hourAgo()).first();
    if (recent.n >= LINKS_PER_HOUR) return "";
  }
  const token = randomToken();
  await env.DB.prepare("INSERT INTO vendor_links (vendor_id, token_hash, expires_at) VALUES (?, ?, ?)")
    .bind(vendorId, await sha256hex(token), new Date(Date.now() + lifetimeMs).toISOString()).run();
  return `${origin}/vendors/continue?t=${token}`;
}

// POST /api/vendor/sign-in. The answer is the same whether or not we know the email, so the page can't be used to
// find out who our vendors are. The email goes out in the background.
async function vendorSignIn(request, env, ctx) {
  const { stop, body } = await guard(request);
  if (stop) return stop;
  const email = String(body.email || "").trim().slice(0, 200);
  if (!emailShape(email)) return reply({ ok: false, error: "Some details need fixing.", fields: ["email"] }, 400);
  const found = await env.DB.prepare("SELECT id, contact_name FROM vendors WHERE email = ?")
    .bind(email.toLowerCase()).first();
  if (found) {
    const origin = new URL(request.url).origin;
    ctx.waitUntil((async () => {
      try {
        const link = await newSignInLink(env, origin, found.id, SIGN_IN_LINK_MINUTES * 60000);
        if (!link) return;
        await sendVendorEmail(env, {
          from: ACCOUNTS_FROM,
          to: email,
          subject: `${tag(env)}Your Prospect Horizon Properties sign-in link`,
          text: [
            `Hi ${firstName(found.contact_name)},`,
            "",
            "Here is your link to your Prospect Horizon Properties vendor page:",
            link,
            "",
            `It works once, for ${SIGN_IN_LINK_MINUTES} minutes. If you didn't ask for it, you can ignore this email.`,
            "",
            ...ACCOUNT_SIGNATURE,
          ].join("\n"),
        });
      } catch (err) {
        console.error("Sign-in link failed", err && err.message);
      }
    })());
  }
  return reply({ ok: true });
}

// GET /vendors/continue?t=... A small page with no analytics. Its button sends the link to /api/vendor/session.
// The page is built ahead of time (app/routes/vendor-continue.tsx) and gets the link in the HTML (see shellPage).
function continuePage(url, env) {
  const t = url.searchParams.get("t") || "";
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(t)) return continueView(url, env, "This link doesn't work", { view: "incomplete" }, 400);
  return continueView(url, env, "Continue to your vendor page", { view: "continue", t, days: SESSION_DAYS });
}

// The /vendors/continue page with one of its views: the button, or an answer to it.
const continueView = (url, env, title, data, status) => shellPage(url, env, "/vendors/continue", title, data, status);

// POST /api/vendor/session: uses the link up, starts a 30-day session, and opens the vendor page.
async function vendorSession(request, env) {
  const url = new URL(request.url);
  if (!sameOrigin(request)) return continueView(url, env, "This link doesn't work", { view: "wrong-site" }, 403);
  let t = "";
  try {
    t = String((await request.formData()).get("t") || "");
  } catch {
    t = "";
  }
  const now = new Date().toISOString();
  // One statement both checks and uses up the link, so the same link can't work twice.
  const spent = t && await env.DB.prepare(
    `UPDATE vendor_links SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
     RETURNING vendor_id`
  ).bind(now, await sha256hex(t), now).first();
  if (!spent) {
    return continueView(url, env, "This link doesn't work", { view: "expired" }, 400);
  }
  const session = randomToken();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO vendor_sessions (vendor_id, token_hash, expires_at) VALUES (?, ?, ?)")
      .bind(spent.vendor_id, await sha256hex(session), new Date(Date.now() + SESSION_DAYS * 86400000).toISOString()),
    env.DB.prepare("UPDATE vendors SET last_sign_in_at = ? WHERE id = ?").bind(now, spent.vendor_id),
  ]);
  return new Response(null, {
    status: 303,
    headers: {
      Location: "/vendors/account?signed_in=1",
      "Set-Cookie": `${SESSION_COOKIE}=${session}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`,
      "Cache-Control": "no-store",
    },
  });
}

// The signed-in vendor, or null.
async function currentVendor(request, env) {
  const match = (request.headers.get("Cookie") || "").match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([A-Za-z0-9_-]+)`));
  if (!match) return null;
  return env.DB.prepare(
    `SELECT v.id, v.email, v.business_name, v.contact_name, v.phone FROM vendor_sessions s
     JOIN vendors v ON v.id = s.vendor_id WHERE s.token_hash = ? AND s.expires_at > ?`
  ).bind(await sha256hex(match[1]), new Date().toISOString()).first();
}

// GET /api/vendor/me: the vendor, each job they sent times for (their latest times), the confirmed visit, and their
// uploaded files. The street address is sent only for a job whose visit is confirmed.
async function vendorMe(request, env) {
  const vendor = await currentVendor(request, env);
  if (!vendor) return reply({ ok: false, error: "Sign in first." }, 401);
  const [{ results: answers }, { results: files }, { results: visits }] = await env.DB.batch([
    env.DB.prepare(
      `SELECT r.id, r.created_at, j.id AS job_id, j.slug, j.title, j.trade, j.street, j.city, j.state, j.zip,
         j.access_notes, j.timezone, j.status, group_concat(s.start_utc, ',') AS starts
       FROM vendor_responses r JOIN jobs j ON j.id = r.job_id LEFT JOIN vendor_slots s ON s.response_id = r.id
       WHERE lower(r.email) = ? GROUP BY r.id ORDER BY r.id DESC`
    ).bind(vendor.email),
    env.DB.prepare("SELECT id, job_id, file_name, size, created_at FROM estimates WHERE vendor_id = ? ORDER BY id")
      .bind(vendor.id),
    env.DB.prepare(
      `SELECT v.job_id, v.start_utc FROM visits v JOIN vendor_responses r ON r.id = v.response_id
       WHERE lower(r.email) = ? ORDER BY v.confirmed_at DESC`
    ).bind(vendor.email),
  ]);
  const visitFor = new Map();
  for (const v of visits) if (!visitFor.has(v.job_id)) visitFor.set(v.job_id, v.start_utc);
  const jobs = new Map();
  for (const a of answers) {
    if (jobs.has(a.job_id)) continue; // the latest answer for each job counts
    const starts = (a.starts || "").split(",").filter(Boolean).sort();
    const visit = visitFor.get(a.job_id);
    jobs.set(a.job_id, {
      slug: a.slug,
      title: a.title,
      trade: a.trade,
      place: `${a.city}, ${a.state} ${a.zip}`,
      zone: zoneName(a.timezone),
      open: a.status === "open",
      sent_at: a.created_at,
      times: starts.map((s) => windowLabel(s, a.timezone)),
      // Once the visit is confirmed, the vendor sees it with the street address and the access notes.
      visit: visit ? windowLabel(visit, a.timezone) : "",
      address: visit ? `${a.street}, ${a.city}, ${a.state} ${a.zip}` : "",
      access: visit ? a.access_notes || "" : "",
      files: [],
    });
  }
  for (const f of files) {
    const job = jobs.get(f.job_id);
    if (job) job.files.push({ name: f.file_name, size: f.size, uploaded_at: f.created_at });
  }
  return reply({
    ok: true,
    vendor: { business_name: vendor.business_name, contact_name: vendor.contact_name, email: vendor.email },
    jobs: [...jobs.values()],
  });
}

// "Sat, Dec 12, 11 AM–1 PM" for a window that starts at the given moment.
function windowLabel(startIso, tz) {
  const p = zoneParts(Date.parse(startIso), tz);
  return `${DAY_LABEL.format(new Date(Date.UTC(p.year, p.month - 1, p.day, 12)))}, ${hourRange(p.hour, p.hour + 2)}`;
}

// PUT /api/vendor/estimates?job=<slug>&name=<file name>, with one file as the body. The file streams straight into
// storage, then its first bytes are checked: PDF, JPG, PNG and HEIC are kept; anything else is deleted.
async function uploadEstimate(request, url, env) {
  if (!sameOrigin(request)) return reply({ ok: false, error: "Wrong site." }, 403);
  const vendor = await currentVendor(request, env);
  if (!vendor) return reply({ ok: false, error: "Sign in first." }, 401);
  // Uploads open once the vendor's visit for the job is confirmed.
  const job = await env.DB.prepare(
    `SELECT j.id, j.slug FROM jobs j WHERE j.slug = ?
     AND EXISTS (SELECT 1 FROM visits v JOIN vendor_responses r ON r.id = v.response_id
                 WHERE v.job_id = j.id AND lower(r.email) = ?)`
  ).bind(url.searchParams.get("job") || "", vendor.email).first();
  if (!job) return reply({ ok: false, error: "Uploads open once your visit for this job is confirmed." }, 403);
  const size = Number(request.headers.get("Content-Length"));
  if (!(size > 0) || !request.body) return reply({ ok: false, error: "Send the file." }, 411);
  if (size > MAX_FILE_BYTES) return reply({ ok: false, error: "Each file can be up to 20 MB.", fields: ["size"] }, 413);
  const recent = await env.DB.prepare(
    "SELECT count(*) AS n FROM estimates WHERE vendor_id = ? AND job_id = ? AND created_at > ?"
  ).bind(vendor.id, job.id, hourAgo()).first();
  if (recent.n >= UPLOADS_PER_HOUR) return reply({ ok: false, error: "Too many files this hour. Try again later." }, 429);

  const name = safeFileName(url.searchParams.get("name") || "");
  const key = `estimates/${job.slug}/${vendor.id}/${randomToken().slice(0, 16)}-${name}`;
  const stored = await env.ESTIMATES.put(key, request.body);
  if (!stored || stored.size > MAX_FILE_BYTES) {
    await env.ESTIMATES.delete(key);
    return reply({ ok: false, error: "Each file can be up to 20 MB.", fields: ["size"] }, 413);
  }
  const head = await env.ESTIMATES.get(key, { range: { offset: 0, length: 16 } });
  const type = sniffType(head ? new Uint8Array(await head.arrayBuffer()) : new Uint8Array());
  if (!type) {
    await env.ESTIMATES.delete(key);
    return reply({ ok: false, error: "Upload a PDF, JPG, PNG or HEIC file.", fields: ["type"] }, 415);
  }
  const row = await env.DB.prepare(
    `INSERT INTO estimates (vendor_id, job_id, r2_key, file_name, content_type, size, download_hash)
     VALUES (?, ?, ?, ?, ?, ?, '') RETURNING id`
  ).bind(vendor.id, job.id, key, name, type, stored.size).first();
  return reply({ ok: true, id: row.id });
}

// "240 KB" or "3.4 MB".
function fileSize(bytes) {
  return bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
}

// The file's real type from its first bytes, or "" if it isn't one we take.
function sniffType(b) {
  const at = (i, ...xs) => xs.every((x, k) => b[i + k] === x);
  if (at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf"; // %PDF-
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  const brand = String.fromCharCode(...b.slice(8, 12));
  if (at(4, 0x66, 0x74, 0x79, 0x70) && ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"].includes(brand)) {
    return "image/heic"; // iPhone photos
  }
  return "";
}

// Letters, digits, dots, dashes and underscores only, at most 80 characters, keeping the end (the extension).
function safeFileName(raw) {
  const name = String(raw).normalize("NFKD").replace(/[^\w. -]+/g, "").trim().replace(/\s+/g, "-")
    .replace(/^\.+/, "").slice(-80);
  return name || "quote";
}

// POST /api/vendor/estimates/notify {ids, total, note}, after a vendor's files are uploaded. Gives each file a
// private download link and emails Hansen once for the whole upload.
async function notifyEstimates(request, env, ctx) {
  if (!sameOrigin(request)) return reply({ ok: false, error: "Wrong site." }, 403);
  const vendor = await currentVendor(request, env);
  if (!vendor) return reply({ ok: false, error: "Sign in first." }, 401);
  let body;
  try {
    body = await request.json();
  } catch {
    return reply({ ok: false, error: "Send JSON." }, 400);
  }
  const ids = Array.isArray(body.ids) ? [...new Set(body.ids.map(Number).filter(Number.isInteger))].slice(0, MAX_FILES) : [];
  if (!ids.length) return reply({ ok: false, error: "No files." }, 400);
  const total = String(body.total ?? "").trim().slice(0, 40);
  const note = String(body.note ?? "").trim().slice(0, 1000);
  const { results: files } = await env.DB.prepare(
    `SELECT e.id, e.file_name, e.size, e.download_hash, j.title, j.city, j.state FROM estimates e
     JOIN jobs j ON j.id = e.job_id WHERE e.vendor_id = ? AND e.id IN (${ids.map(() => "?").join(", ")})`
  ).bind(vendor.id, ...ids).all();
  const fresh = files.filter((f) => !f.download_hash);
  if (!fresh.length) return reply({ ok: true, files: 0 });

  const origin = new URL(request.url).origin;
  const links = [];
  const updates = [];
  for (const f of fresh) {
    const token = randomToken();
    links.push({ ...f, url: `${origin}/estimates/${f.id}/${token}` });
    updates.push(env.DB.prepare("UPDATE estimates SET download_hash = ?, total = ?, note = ? WHERE id = ?")
      .bind(await sha256hex(token), total, note, f.id));
  }
  await env.DB.batch(updates);
  if (env.LEAD_EMAIL && env.LEAD_TO) ctx.waitUntil(notifyEstimateEmail(env, vendor, links, total, note));
  return reply({ ok: true, files: fresh.length });
}

async function notifyEstimateEmail(env, vendor, links, total, note) {
  const first = links[0]; // every file in one upload is for the same job
  const text = [
    `${vendor.business_name} uploaded a quote for "${first.title}" (${first.city}, ${first.state}).`,
    "",
    `Contact: ${vendor.contact_name}`,
    `Phone: ${vendor.phone}`,
    `Email: ${vendor.email}`,
    `Total price they gave: ${total || "(not given)"}`,
    "",
    "Notes:",
    note || "(nothing)",
    "",
    "Files (each link is private; don't forward it):",
    ...links.map((l) => `- ${l.file_name} (${fileSize(l.size)})\n  ${l.url}`),
    "",
    `Reply to this email to answer ${vendor.contact_name} directly.`,
  ].join("\n");
  const subject = `${tag(env)}Quote from ${vendor.business_name}: ${first.title}`;
  try {
    await env.LEAD_EMAIL.send(new EmailMessage(VENDOR_NOTICE_FROM, env.LEAD_TO,
      rawEmail(env, { from: VENDOR_NOTICE_FROM, replyTo: vendor.email, subject, text, messageId: `estimate-${first.id}` })));
  } catch (err) {
    console.error("Estimate email failed", first.id, err && err.message);
  }
}

// GET /estimates/<id>/<token>: Hansen's private link to one file. Always a download, never shown in the browser.
async function downloadEstimate(env, id, token) {
  const row = await env.DB.prepare("SELECT r2_key, file_name, content_type, download_hash FROM estimates WHERE id = ?")
    .bind(id).first();
  if (!row || !row.download_hash || !sameKey(await sha256hex(token), row.download_hash)) {
    return new Response("Not found.", { status: 404 });
  }
  const object = await env.ESTIMATES.get(row.r2_key);
  if (!object) return new Response("Not found.", { status: 404 });
  return new Response(object.body, {
    headers: {
      "Content-Type": row.content_type,
      "Content-Disposition": `attachment; filename="${row.file_name}"`,
      "Content-Length": String(object.size),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

// POST /api/vendor/sign-out: ends this device's session.
async function vendorSignOut(request, env) {
  if (!sameOrigin(request)) return reply({ ok: false, error: "Wrong site." }, 403);
  const match = (request.headers.get("Cookie") || "").match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([A-Za-z0-9_-]+)`));
  if (match) await env.DB.prepare("DELETE FROM vendor_sessions WHERE token_hash = ?").bind(await sha256hex(match[1])).run();
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Set-Cookie": `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
    },
  });
}



// Serves a page built ahead of time (a "shell", from app/routes/) with the data it shows, for the sign-in link and
// visit confirmation steps. These pages load no analytics. The data goes into the HTML as a JSON block that the page
// reads (app/worker-pages/page-data.ts), so the link's code travels only in this one answer, as it did when the
// Worker wrote the whole page. "<" is escaped, so no value can close the script tag. The title is set here too, so
// it is right before the page's script runs.
async function shellPage(url, env, path, title, data, status = 200) {
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    // "origin" sends only the site's address onward, never the link's code. ("no-referrer" would make Chrome send
    // "null" as the Origin of the Continue button's post, which the same-site check refuses.)
    "Referrer-Policy": "origin",
  };
  const shell = await env.ASSETS.fetch(new Request(new URL(path, url)));
  if (!shell.ok) {
    console.error("Page shell missing", path, shell.status);
    return new Response(`${title} · Prospect Horizon Properties`, { status: status === 200 ? 500 : status, headers });
  }
  const json = JSON.stringify({ title, ...data }).replace(/</g, "\\u003c");
  // The answer to a button's post (at /api/...) shows the page's address, before the page's router starts, so the
  // router finds the page. It also means reloading shows the page again instead of sending the post twice.
  const moveTo = url.pathname === path ? "" : `<script>history.replaceState(null, "", ${JSON.stringify(path)});</script>`;
  const page = new HTMLRewriter()
    .on("title", { element(el) { el.setInnerContent(`${title} · Prospect Horizon Properties`); } })
    .on("head", {
      element(el) {
        el.prepend(moveTo, { html: true });
        el.append(`<script type="application/json" id="page-data">${json}</script>`, { html: true });
      },
    })
    .transform(shell);
  return new Response(page.body, { status, headers });
}




// ---------- Shared helpers ----------

function rawEmail(env, { from = FROM, replyTo, subject, text, messageId }) {
  return [
    `From: Prospect Horizon Properties website <${from}>`,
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


const pad = (n) => String(n).padStart(2, "0");

