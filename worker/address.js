// Address suggestions for the contact form (Hansen, 2026-12-16): as a lead types the street address, the page asks
// here, and this asks Google's Places API (New) for matching U.S. and Canadian addresses. Picking one fills in the
// street, city, state and ZIP code. Google's key stays here, never in the page.
//   POST /api/address/suggest { q, session }  → { ok, suggestions: [{ id, main, secondary }] }
//   POST /api/address/details { id, session } → { ok, address: { street, city, state, zip, country } }
// `session` is a random code the page makes for one round of typing and picking, so Google bills it as one session.
//
// Setting, set in Cloudflare: GOOGLE_PLACES_KEY, an API key limited to Places API (New) (a secret). Without it, the
// page gets no suggestions and the form works as before.

import { sameOrigin, reply } from "./lib.js";

const PLACES = "https://places.googleapis.com/v1";
const SESSION = /^[A-Za-z0-9_-]{16,64}$/;
const PLACE_ID = /^[A-Za-z0-9_-]{10,300}$/;

export function addressRoute(request, url, env) {
  if (url.pathname !== "/api/address/suggest" && url.pathname !== "/api/address/details") return null;
  if (request.method !== "POST") return reply({ ok: false, error: "Use POST." }, 405);
  // Only this site's own pages may ask (each request costs money). A browser always sends Origin on a POST.
  if (!request.headers.get("Origin") || !sameOrigin(request)) return reply({ ok: false, error: "Wrong site." }, 403);
  if (!env.GOOGLE_PLACES_KEY) return reply({ ok: false, error: "unavailable" }, 503);
  return url.pathname.endsWith("suggest") ? suggest(request, env) : details(request, env);
}

async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}

async function suggest(request, env) {
  const body = await readJson(request);
  const q = typeof body.q === "string" ? body.q.trim().slice(0, 200) : "";
  const session = typeof body.session === "string" && SESSION.test(body.session) ? body.session : "";
  if (q.length < 3 || !session) return reply({ ok: false, error: "Enter at least 3 characters." }, 400);
  const res = await fetch(`${PLACES}/places:autocomplete`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": env.GOOGLE_PLACES_KEY },
    body: JSON.stringify({
      input: q,
      sessionToken: session,
      includedRegionCodes: ["us", "ca"],
      includedPrimaryTypes: ["street_address", "premise", "subpremise"],
      languageCode: "en",
    }),
  });
  // Only the status goes in the log: what people type is part of their address.
  if (!res.ok) {
    console.error("Places suggestions answered", res.status);
    return reply({ ok: false, error: "unavailable" }, 502);
  }
  const data = await res.json();
  const suggestions = (data.suggestions || [])
    .map((s) => s.placePrediction)
    .filter((p) => p && p.placeId)
    .slice(0, 5)
    .map((p) => ({
      id: p.placeId,
      main: (p.structuredFormat && p.structuredFormat.mainText && p.structuredFormat.mainText.text) || (p.text && p.text.text) || "",
      secondary: (p.structuredFormat && p.structuredFormat.secondaryText && p.structuredFormat.secondaryText.text) || "",
    }));
  return reply({ ok: true, suggestions });
}

// Google's address parts → the form's fields.
export function formFields(components) {
  const part = (type, short = false) => {
    const c = (components || []).find((x) => (x.types || []).includes(type));
    return c ? (short ? c.shortText : c.longText) || "" : "";
  };
  const street = [part("street_number"), part("route")].filter(Boolean).join(" ");
  return {
    street,
    city: part("locality") || part("postal_town") || part("sublocality_level_1") || part("administrative_area_level_3"),
    state: part("administrative_area_level_1", true),
    zip: part("postal_code"),
    country: part("country", true),
  };
}

async function details(request, env) {
  const body = await readJson(request);
  const id = typeof body.id === "string" && PLACE_ID.test(body.id) ? body.id : "";
  const session = typeof body.session === "string" && SESSION.test(body.session) ? body.session : "";
  if (!id || !session) return reply({ ok: false, error: "Choose an address from the list." }, 400);
  const res = await fetch(`${PLACES}/places/${id}?sessionToken=${session}&languageCode=en`, {
    headers: { "X-Goog-Api-Key": env.GOOGLE_PLACES_KEY, "X-Goog-FieldMask": "addressComponents" },
  });
  if (!res.ok) {
    // Google's error code and message (about the place ID, never the person), to diagnose a refusal.
    const why = await res.json().catch(() => ({}));
    console.error("Places details answered", res.status, why.error && why.error.status, String((why.error && why.error.message) || "").slice(0, 200));
    return reply({ ok: false, error: "unavailable" }, 502);
  }
  const data = await res.json();
  return reply({ ok: true, address: formFields(data.addressComponents) });
}
