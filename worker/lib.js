// Helpers shared by the site's Worker (index.js) and the tenant portal (portal.js, firebase.js).

// Account emails (sign-in links, password links, invites, rent receipts) come from this address, never hansen@
// (Hansen, 2026-12-14). Replies reach Hansen through the Email Routing rule for accounts@.
export const ACCOUNTS_FROM = "Prospect Horizon Properties <accounts@prospecthorizon.properties>";
export const ACCOUNT_SIGNATURE = ["Prospect Horizon Properties", "Text (470) 470-4669"];

// Checks both forms share. Gives back { stop } with the answer to send right away, or { body } to carry on.
// Only accept requests sent from this site. A browser can send "null" as the origin, which is no web address.
export function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

export async function guard(request) {
  if (!sameOrigin(request)) return { stop: reply({ ok: false, error: "Wrong site." }, 403) };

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

// An email address with a sensible shape: name@domain.tld, with no spaces, no doubled dots and a real-looking
// ending. vendors.html runs the same check in the browser.
export function emailShape(v) {
  if (v.length > 254) return false;
  const at = v.lastIndexOf("@");
  if (at < 1) return false;
  const local = v.slice(0, at);
  const domain = v.slice(at + 1);
  if (local.length > 64 || /^\.|\.$|\.\./.test(local)) return false;
  return /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) &&
    /^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/.test(domain);
}

export const hourAgo = () => new Date(Date.now() - 3600000).toISOString().replace(/\.\d{3}Z$/, "Z");
export const tag = (env) => (env.ENVIRONMENT === "staging" ? "[STAGING] " : "");

export function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return b64url(btoa(bin));
}

export async function sha256hex(s) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Emails one person through Resend. Without the key (local runs), the email is written to the log instead.
export async function sendEmail(env, { from, to, subject, text }) {
  if (!env.RESEND_API_KEY) {
    console.log("EMAIL (not sent: no RESEND_API_KEY)\n" + JSON.stringify({ from, to, subject, text }));
    return true;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text, html: textToHtml(text) }),
  });
  if (!res.ok) console.error("Resend refused the email", res.status, (await res.text()).slice(0, 300));
  return res.ok;
}

// The plain-text email as simple HTML: escaped, with line breaks kept and web addresses made clickable.
export function textToHtml(text) {
  const safe = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const linked = safe.replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`);
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5">${linked.replace(/\n/g, "<br>")}</div>`;
}

// A Google access token for a service account (keyJson is its JSON key), for one scope. Kept until 5 minutes before
// it runs out, so a busy minute doesn't sign in to Google on every request.
const TOKENS = new Map();

export async function googleToken(keyJson, scope) {
  const key = JSON.parse(keyJson);
  const id = `${key.client_email} ${scope}`;
  const kept = TOKENS.get(id);
  if (kept && kept.expires > Date.now() + 300000) return kept.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(base64(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claims = b64url(base64(JSON.stringify({
    iss: key.client_email,
    scope,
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
  const data = await res.json();
  TOKENS.set(id, { token: data.access_token, expires: Date.now() + (Number(data.expires_in) || 3600) * 1000 });
  return data.access_token;
}

// For tests: forget the kept Google tokens.
export function forgetGoogleTokens() {
  TOKENS.clear();
}

export function base64(s) {
  let bin = "";
  for (const byte of new TextEncoder().encode(s)) bin += String.fromCharCode(byte);
  return btoa(bin);
}

export const b64url = (b64) => b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function reply(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
