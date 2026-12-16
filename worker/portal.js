// The tenant portal's sign-in (board card #6, milestone 1). Landlords sign in at /owners and tenants at /tenants, on
// our own pages (Hansen, 2026-12-14: custom UI is "critically important"). In the browser, the pages use Firebase
// Authentication for passwords and "Continue with Google". The page then sends Firebase's signed pass here; the
// Worker checks it and starts its own 30-day session (the ph_portal cookie), and the page signs out of Firebase.
//
// Who gets in:
//   - Owners are added by hand, by email (the owners table). There's no public owner sign-up. A Firebase user with
//     that email is linked to the owner on first sign-in, once the email is shown to be theirs: Google says so, or
//     they used the password link we emailed to that address.
//   - Tenants join through an emailed invite (leases.js). Signing up from the invite link, with the invited email,
//     makes them active on that lease; /tenants then lets them in.
// Settings, set in Cloudflare:
//   FIREBASE_PROJECT_ID  the Firebase project (wrangler.jsonc; public)
//   FIREBASE_SA_KEY      the JSON key of a service account with the "Firebase Authentication Admin" role (a secret).
//                        It checks that a user isn't turned off or signed out everywhere, makes password links, and
//                        marks an email as checked. Without it, sign-in answers 503 and the rest of the site works.

import {
  ACCOUNTS_FROM, ACCOUNT_SIGNATURE, sameOrigin, guard, emailShape, hourAgo, tag, randomToken, sha256hex, sendEmail,
  reply,
} from "./lib.js";
import {
  verifyIdToken, lookupUser, lookupEmail, createUser, passwordResetCode, markEmailVerified, MissingSetup,
} from "./firebase.js";
import { leaseRoute, liveInvite, INVITE_GONE } from "./leases.js";

export const PORTAL_COOKIE = "ph_portal";
export const PORTAL_SESSION_DAYS = 30;
const RECENT_SIGN_IN_SECONDS = 5 * 60; // a pass becomes a session only within 5 minutes of signing in
const PASSWORD_LINK_MINUTES = 60; // Firebase's password codes also last an hour
const PASSWORD_LINKS_PER_HOUR = 3; // per email address
const SESSIONS_PER_HOUR = 20; // new sessions per account

// The React pages, built ahead of time to build/client/<address>/index.html (react-router.config.ts). The asset
// request carries no query string, so the link's one-time code never reaches the file lookup.
const PAGES = {
  "/owners": "/owners",
  "/tenants": "/tenants",
  "/tenants/invite": "/tenants/invite",
  "/account/action": "/account/action",
};

// The answer for a portal address, or null when the address isn't the portal's.
export function portalRoute(request, url, env, ctx) {
  const page = PAGES[url.pathname];
  if (page) {
    if (request.method !== "GET" && request.method !== "HEAD") return reply({ ok: false, error: "Use GET." }, 405);
    return env.ASSETS.fetch(new Request(new URL(page, url), request));
  }
  if (url.pathname.startsWith("/__/auth/")) return authPassThrough(request, url, env);
  const api = {
    "/api/portal/session": ["POST", () => startSession(request, env, ctx)],
    "/api/portal/me": ["GET", () => me(request, env)],
    "/api/portal/sign-out": ["POST", () => signOut(request, env)],
    "/api/portal/password-link": ["POST", () => passwordLink(request, env, ctx)],
  }[url.pathname];
  if (!api) return leaseRoute(request, url, env, ctx); // leases, properties and invites (leases.js)
  if (request.method !== api[0]) return reply({ ok: false, error: `Use ${api[0]}.` }, 405);
  return api[1]();
}

// "Continue with Google" runs through our own address (/__/auth/...), so Google's screen says the sign-in continues
// to prospecthorizon.properties rather than Firebase's address. Firebase's pages are passed through unchanged, as
// Firebase's guide describes (https://firebase.google.com/docs/auth/web/redirect-best-practices, option 3).
function authPassThrough(request, url, env) {
  if (request.method !== "GET" && request.method !== "HEAD") return reply({ ok: false, error: "Use GET." }, 405);
  if (!env.FIREBASE_PROJECT_ID) return new Response("Not found", { status: 404 });
  const headers = new Headers(request.headers);
  headers.delete("cookie");
  return fetch(`https://${env.FIREBASE_PROJECT_ID}.firebaseapp.com${url.pathname}${url.search}`, {
    method: request.method,
    headers,
    redirect: "manual",
  });
}

const MESSAGES = {
  refused: { error: "signed_out", message: "We couldn't sign you in. Please try again." },
  stale: { error: "stale", message: "Please sign in again." },
  verify: {
    error: "verify",
    message: "First we need to check that this email is yours. We can email you a link to set your password.",
  },
  owner: {
    error: "no_account",
    message: "This email isn't set up as an owner account. Questions? Text or call (470) 470-4669.",
  },
  tenant: {
    error: "no_account",
    message: "We don't have a tenant account for this email. Your landlord sends you an invite by email.",
  },
  busy: { error: "busy", message: "Too many sign-ins in the last hour. Please try again later." },
  unavailable: { error: "unavailable", message: "Sign-in isn't available right now. Please try again later." },
};
const answer = (key, status) => reply({ ok: false, ...MESSAGES[key] }, status);

// POST /api/portal/session { idToken, as: "owner" | "tenant", proof? }. proof is the code from a password link we
// emailed (the p= in its address), which shows the email is the user's.
async function startSession(request, env, ctx) {
  if (!sameOrigin(request)) return reply({ ok: false, error: "Wrong site." }, 403);
  let body;
  try {
    body = await request.json();
  } catch {
    return reply({ ok: false, error: "Send JSON." }, 400);
  }
  const as = body && (body.as === "owner" || body.as === "tenant") ? body.as : "";
  const idToken = body && typeof body.idToken === "string" ? body.idToken : "";
  const proof = body && typeof body.proof === "string" && /^[A-Za-z0-9_-]{20,100}$/.test(body.proof) ? body.proof : "";
  if (!as || !idToken || idToken.length > 6000) return reply({ ok: false, error: "Some details are missing." }, 400);
  if (!env.FIREBASE_PROJECT_ID) return answer("unavailable", 503);

  let claims;
  try {
    claims = await verifyIdToken(idToken, env.FIREBASE_PROJECT_ID);
  } catch (err) {
    // Only the failed check's name goes in the log, never the pass.
    console.warn("Portal sign-in refused:", (err && err.code) || "error");
    return err && err.code === "keys_unavailable" ? answer("unavailable", 503) : answer("refused", 401);
  }
  if (Math.floor(Date.now() / 1000) - claims.auth_time > RECENT_SIGN_IN_SECONDS) return answer("stale", 401);
  const provider = claims.firebase && claims.firebase.sign_in_provider;
  if (provider !== "password" && provider !== "google.com") return answer("refused", 401);
  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";

  // A tenant accepting an emailed invite (body.invite is the link's code). The link shows the email is theirs (A6),
  // and they must sign in with the invited email (C6).
  let invite = null;
  if (as === "tenant" && body.invite !== undefined) {
    invite = await liveInvite(env, body.invite);
    if (!invite) return reply({ ok: false, ...INVITE_GONE }, 410);
    if (email !== invite.email) {
      return reply({
        ok: false,
        error: "wrong_email",
        message: `Use ${invite.email} to accept this invite. It's the address your landlord invited.`,
      }, 403);
    }
  }

  let account = await env.DB.prepare(
    `SELECT a.id, o.id AS owner_id FROM accounts a LEFT JOIN owners o ON o.id = a.owner_id WHERE a.firebase_uid = ?`
  ).bind(claims.sub).first();

  // A seeded owner's email that isn't linked yet is linked now, once the email is shown to be theirs.
  let linkOwner = null;
  let proofLink = null;
  if (!account || !account.owner_id) {
    const owner = email ? await env.DB.prepare("SELECT id FROM owners WHERE email = ?").bind(email).first() : null;
    if (owner) {
      if (claims.email_verified === true) linkOwner = owner;
      else if (proof && (proofLink = await liveLink(env, "password", proof, email))) linkOwner = owner;
      else if (!invite && (!account || as === "owner")) return answer("verify", 403);
    }
    if (!account && !linkOwner && !invite) return answer(as, 403);
  }

  // Firebase's own record has the last word: a user turned off in Firebase, or a pass from before a password change
  // or a "sign out everywhere", is refused.
  let user;
  try {
    user = await lookupUser(env, claims.sub);
  } catch (err) {
    if (err instanceof MissingSetup) return answer("unavailable", 503);
    console.error("Firebase lookup failed:", err && err.message);
    return answer("unavailable", 503);
  }
  if (!user || user.disabled || Number(user.validSince || 0) > claims.iat) return answer("stale", 401);

  const checked = () => ctx.waitUntil(markEmailVerified(env, claims.sub).catch((err) => {
    console.error("Marking the email checked failed:", err && err.message);
  }));
  if (proofLink) {
    // One statement checks and uses up the link, so the same link can't work twice.
    const spent = await env.DB.prepare(
      "UPDATE portal_links SET used_at = ? WHERE id = ? AND used_at IS NULL RETURNING id"
    ).bind(new Date().toISOString(), proofLink.id).first();
    if (!spent) return answer("verify", 403);
    checked();
  }
  if (!account || linkOwner) {
    account = await env.DB.prepare(
      `INSERT INTO accounts (firebase_uid, email, owner_id) VALUES (?, ?, ?)
       ON CONFLICT(firebase_uid) DO UPDATE SET owner_id = coalesce(excluded.owner_id, accounts.owner_id)
       RETURNING id, owner_id`
    ).bind(claims.sub, email, linkOwner ? linkOwner.id : null).first();
  }
  if (invite) {
    const joinedAt = new Date().toISOString();
    // One statement checks and uses up the invite, so the same link can't add two accounts.
    const used = await env.DB.prepare(
      "UPDATE tenant_invites SET used_at = ? WHERE id = ? AND used_at IS NULL AND cancelled_at IS NULL RETURNING id"
    ).bind(joinedAt, invite.id).first();
    if (!used) return reply({ ok: false, ...INVITE_GONE }, 410);
    await env.DB.prepare("UPDATE tenants SET account_id = ?, status = 'active', joined_at = ? WHERE id = ?")
      .bind(account.id, joinedAt, invite.tenant_id).run();
    if (claims.email_verified !== true) checked();
  }
  if (as === "owner" && !account.owner_id) return answer("owner", 403);
  if (as === "tenant") {
    const tenancy = await env.DB.prepare("SELECT 1 FROM tenants WHERE account_id = ? AND status = 'active' LIMIT 1")
      .bind(account.id).first();
    if (!tenancy) return answer("tenant", 403);
  }

  const recent = await env.DB.prepare(
    "SELECT count(*) AS n FROM portal_sessions WHERE account_id = ? AND created_at > ?"
  ).bind(account.id, hourAgo()).first();
  if (recent.n >= SESSIONS_PER_HOUR) return answer("busy", 429);

  const session = randomToken();
  const now = new Date();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO portal_sessions (account_id, token_hash, expires_at) VALUES (?, ?, ?)")
      .bind(account.id, await sha256hex(session), new Date(now.getTime() + PORTAL_SESSION_DAYS * 86400000).toISOString()),
    env.DB.prepare("UPDATE accounts SET last_sign_in_at = ?, email = ? WHERE id = ?")
      .bind(now.toISOString(), email, account.id),
  ]);
  return new Response(JSON.stringify({ ok: true, home: as === "owner" ? "/owners" : "/tenants" }), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Set-Cookie": `${PORTAL_COOKIE}=${session}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${PORTAL_SESSION_DAYS * 86400}`,
    },
  });
}

async function liveLink(env, purpose, token, email) {
  return env.DB.prepare(
    `SELECT id FROM portal_links
     WHERE purpose = ? AND token_hash = ? AND email = ? AND used_at IS NULL AND expires_at > ?`
  ).bind(purpose, await sha256hex(token), email, new Date().toISOString()).first();
}

const sessionToken = (request) => {
  const match = (request.headers.get("Cookie") || "").match(new RegExp(`(?:^|;\\s*)${PORTAL_COOKIE}=([A-Za-z0-9_-]+)`));
  return match ? match[1] : "";
};

// The signed-in account, with its owner (if any), or null.
export async function currentAccount(request, env) {
  const token = sessionToken(request);
  if (!token) return null;
  return env.DB.prepare(
    `SELECT a.id, a.email, o.id AS owner_id, o.first_name,
     EXISTS (SELECT 1 FROM tenants t WHERE t.account_id = a.id AND t.status = 'active') AS is_tenant
     FROM portal_sessions s
     JOIN accounts a ON a.id = s.account_id LEFT JOIN owners o ON o.id = a.owner_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  ).bind(await sha256hex(token), new Date().toISOString()).first();
}

// GET /api/portal/me: who is signed in, and what they can open. Not being signed in is an ordinary answer, not an
// error, so it is 200 with ok: false (a 401 would show as a red error in the browser's console on every signed-out
// visit to /owners or /tenants).
async function me(request, env) {
  const account = await currentAccount(request, env);
  if (!account) return reply({ ok: false, error: "signed_out" });
  return reply({
    ok: true,
    email: account.email,
    first_name: account.first_name || "",
    owner: Boolean(account.owner_id),
    tenant: Boolean(account.is_tenant),
  });
}

async function signOut(request, env) {
  if (!sameOrigin(request)) return reply({ ok: false, error: "Wrong site." }, 403);
  const token = sessionToken(request);
  if (token) await env.DB.prepare("DELETE FROM portal_sessions WHERE token_hash = ?").bind(await sha256hex(token)).run();
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Set-Cookie": `${PORTAL_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
    },
  });
}

// POST /api/portal/password-link { email, as }. "Set or reset your password." The answer is the same whether or not
// we know the email, so the page can't be used to find out who has an account. The email goes out in the background.
async function passwordLink(request, env, ctx) {
  const { stop, body } = await guard(request);
  if (stop) return stop;
  const email = String(body.email || "").trim().slice(0, 200);
  if (!emailShape(email)) return reply({ ok: false, error: "Some details need fixing.", fields: ["email"] }, 400);
  if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_SA_KEY) return answer("unavailable", 503);
  const to = body.as === "tenant" ? "tenants" : "owners";
  const origin = new URL(request.url).origin;
  ctx.waitUntil(sendPasswordLink(env, origin, email.toLowerCase(), to).catch((err) => {
    console.error("Password link failed:", err && err.message);
  }));
  return reply({ ok: true });
}

async function sendPasswordLink(env, origin, email, to) {
  // Only people we know get an email: seeded owners, and anyone who has signed in before.
  const owner = await env.DB.prepare("SELECT first_name FROM owners WHERE email = ?").bind(email).first();
  const known = owner || await env.DB.prepare("SELECT id FROM accounts WHERE email = ?").bind(email).first();
  if (!known) return;
  const recent = await env.DB.prepare(
    "SELECT count(*) AS n FROM portal_links WHERE email = ? AND purpose = 'password' AND created_at > ?"
  ).bind(email, hourAgo()).first();
  if (recent.n >= PASSWORD_LINKS_PER_HOUR) return;
  // A seeded owner who has never signed in has no Firebase user yet: make one, with no password, for the link to set.
  if (!(await lookupEmail(env, email))) await createUser(env, email);
  const code = await passwordResetCode(env, email);
  const proof = randomToken();
  await env.DB.prepare("INSERT INTO portal_links (purpose, email, token_hash, expires_at) VALUES ('password', ?, ?, ?)")
    .bind(email, await sha256hex(proof), new Date(Date.now() + PASSWORD_LINK_MINUTES * 60000).toISOString()).run();
  const link = `${origin}/account/action?mode=resetPassword&oobCode=${encodeURIComponent(code)}&p=${proof}&to=${to}`;
  await sendEmail(env, {
    from: ACCOUNTS_FROM,
    to: email,
    subject: `${tag(env)}Set your Prospect Horizon Properties password`,
    text: [
      owner && owner.first_name ? `Hi ${owner.first_name},` : "Hi,",
      "",
      "Here is your link to set your Prospect Horizon Properties password:",
      link,
      "",
      `It works once, for ${PASSWORD_LINK_MINUTES} minutes. If you didn't ask for it, you can ignore this email. Your password stays the same.`,
      "",
      ...ACCOUNT_SIGNATURE,
    ].join("\n"),
  });
}
