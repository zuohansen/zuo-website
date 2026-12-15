// Firebase Authentication, from the Worker's side. Two jobs:
//   1. Check the signed pass (an "ID token") a page sends right after someone signs in. The pass is a JSON Web
//      Token signed by Google. It is checked here against Google's published keys, as Firebase's guide describes for
//      servers without a Firebase library:
//      https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library
//   2. The admin calls the portal needs (look up a user, create one, make a password link, mark an email checked),
//      through Google's Identity Toolkit API, signed in as the service account in FIREBASE_SA_KEY.

import { googleToken } from "./lib.js";

const KEYS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const ADMIN_SCOPE = "https://www.googleapis.com/auth/cloud-platform";
const SKEW_SECONDS = 60; // clocks differ a little; a pass dated further ahead than this is refused

// Thrown when the admin key isn't set, so callers can answer "not available" rather than "error".
export class MissingSetup extends Error {}

class PassError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

// Google's keys, kept for as long as Google's answer says (its Cache-Control max-age). A pass signed with a key we
// don't have makes us fetch the keys again, at most once a minute, in case Google has just added one.
let kept = null; // { keys: Map(key id → key), expires, fetched }

export function forgetFirebaseKeys() {
  kept = null;
}

async function keyFor(kid) {
  const now = Date.now();
  if (!kept || kept.expires <= now || (!kept.keys.has(kid) && now - kept.fetched > 60000)) {
    const res = await fetch(KEYS_URL);
    if (!res.ok) throw new PassError("keys_unavailable");
    const maxAge = Number(((res.headers.get("Cache-Control") || "").match(/max-age=(\d+)/) || [])[1] || 3600);
    const keys = new Map();
    for (const jwk of (await res.json()).keys || []) {
      if (jwk.kty !== "RSA" || typeof jwk.kid !== "string") continue;
      keys.set(jwk.kid, await crypto.subtle.importKey(
        "jwk", { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
      ));
    }
    kept = { keys, expires: now + maxAge * 1000, fetched: now };
  }
  return kept.keys.get(kid) || null;
}

const fromB64url = (s) => {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const json = (s) => JSON.parse(new TextDecoder().decode(fromB64url(s)));

// The pass's contents when every check passes; otherwise throws an error whose code says which check failed.
// The checks are Firebase's list: the RS256 signature with one of Google's keys, the project as audience, Google's
// issuer for the project, a user ID, not expired, and not issued or signed in later than now.
export async function verifyIdToken(token, projectId, now = Math.floor(Date.now() / 1000)) {
  const parts = String(token).split(".");
  if (parts.length !== 3) throw new PassError("malformed");
  let header, claims;
  try {
    header = json(parts[0]);
    claims = json(parts[1]);
  } catch {
    throw new PassError("malformed");
  }
  if (!header || header.alg !== "RS256" || typeof header.kid !== "string") throw new PassError("algorithm");
  if (!claims || claims.aud !== projectId) throw new PassError("audience");
  if (claims.iss !== `https://securetoken.google.com/${projectId}`) throw new PassError("issuer");
  if (typeof claims.sub !== "string" || !claims.sub || claims.sub.length > 128) throw new PassError("subject");
  if (!(Number.isFinite(claims.exp) && claims.exp > now)) throw new PassError("expired");
  if (!(Number.isFinite(claims.iat) && claims.iat <= now + SKEW_SECONDS)) throw new PassError("issued_later");
  if (!(Number.isFinite(claims.auth_time) && claims.auth_time <= now + SKEW_SECONDS)) throw new PassError("auth_time");
  const key = await keyFor(header.kid);
  if (!key) throw new PassError("unknown_key");
  let signature;
  try {
    signature = fromB64url(parts[2]);
  } catch {
    throw new PassError("malformed");
  }
  const ok = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5", key, signature, new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
  );
  if (!ok) throw new PassError("signature");
  return claims;
}

async function admin(env, path, body) {
  if (!env.FIREBASE_SA_KEY || !env.FIREBASE_PROJECT_ID) throw new MissingSetup("FIREBASE_SA_KEY isn't set");
  const token = await googleToken(env.FIREBASE_SA_KEY, ADMIN_SCOPE);
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  // The answer's text can hold the email address, so only the status goes in the log.
  if (!res.ok) throw new Error(`Firebase ${path} answered ${res.status}`);
  return res.json();
}

// The user's record, or null. validSince (seconds) is when their passes were last revoked, for example by a
// password change; disabled is true when the user is turned off in Firebase.
export async function lookupUser(env, uid) {
  const data = await admin(env, "/accounts:lookup", { localId: [uid] });
  return (data.users && data.users[0]) || null;
}

export async function lookupEmail(env, email) {
  const data = await admin(env, "/accounts:lookup", { email: [email] });
  return (data.users && data.users[0]) || null;
}

// A new user with no password, for a seeded owner's first "set your password" link.
export async function createUser(env, email) {
  const data = await admin(env, "/accounts", { email, emailVerified: false });
  return data.localId;
}

// The one-time code for a password link. Firebase gives back a link to its own page; we keep only the code and put
// it in a link to our own page (/account/action), which finishes the job in the browser.
export async function passwordResetCode(env, email) {
  const data = await admin(env, "/accounts:sendOobCode", { requestType: "PASSWORD_RESET", email, returnOobLink: true });
  let code = null;
  try {
    code = new URL(data.oobLink).searchParams.get("oobCode");
  } catch {
    code = null;
  }
  if (!code) throw new Error("Firebase gave no password code");
  return code;
}

export async function markEmailVerified(env, uid) {
  await admin(env, "/accounts:update", { localId: uid, emailVerified: true });
}
