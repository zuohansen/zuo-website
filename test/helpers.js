// Test helpers for the tenant portal. Every outside service is answered here, never called for real:
//   - Google's signing keys: a key pair made for the tests, so tests can sign their own Firebase passes.
//   - Google sign-in for the service account, Firebase's admin API (Identity Toolkit) and Resend.
// The Worker runs in the same place as the tests, so replacing fetch here replaces it for the Worker too.
import { env, createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { vi } from "vitest";
import worker from "../worker/index.js";
import { forgetFirebaseKeys } from "../worker/firebase.js";
import { forgetGoogleTokens, sha256hex } from "../worker/lib.js";

export const SITE = "https://prospecthorizon.properties";
export const PROJECT = "prospect-horizon";
export const KEYS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
export const OWNER_EMAIL = "owner@example.com"; // made-up data only: this folder is public
export { sha256hex };

const b64url = (bytes) => {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const text = (o) => b64url(new TextEncoder().encode(JSON.stringify(o)));

async function keyPair() {
  return crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true, ["sign", "verify"]
  );
}

let keys = null;
// The published test key (kid "test-key-1") and a second key Google never published.
export async function testKeys() {
  if (keys) return keys;
  const published = await keyPair();
  const stranger = await keyPair();
  const jwk = await crypto.subtle.exportKey("jwk", published.publicKey);
  keys = {
    privateKey: published.privateKey,
    strangerKey: stranger.privateKey,
    jwk: { kty: "RSA", n: jwk.n, e: jwk.e, kid: "test-key-1", alg: "RS256", use: "sig" },
  };
  return keys;
}

// A Firebase pass (ID token) for a made-up user, signed with the test key unless told otherwise.
export async function idToken(claims = {}, { kid = "test-key-1", header = {}, key } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const body = {
    iss: `https://securetoken.google.com/${PROJECT}`,
    aud: PROJECT,
    sub: "uid-owner",
    email: OWNER_EMAIL,
    email_verified: true,
    auth_time: now - 10,
    iat: now - 10,
    exp: now + 3600,
    firebase: { sign_in_provider: "google.com" },
    ...claims,
  };
  const head = text({ alg: "RS256", kid, typ: "JWT", ...header });
  const payload = text(body);
  const signer = key || (await testKeys()).privateKey;
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", signer, new TextEncoder().encode(`${head}.${payload}`)));
  return `${head}.${payload}.${b64url(sig)}`;
}

// Answers every outside request. users: Firebase's user records by ID. Returns what the tests can check.
export function fakeOutside({ users = {} } = {}) {
  const seen = { calls: [], emails: [], updates: [], created: [], users: { ...users }, claude: [], claudeAnswer: { found: {} } };
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    const body = typeof init.body === "string" ? init.body : init.body ? String(init.body) : "";
    seen.calls.push({ url, init, body });
    if (url === KEYS_URL) {
      return Response.json({ keys: [(await testKeys()).jwk] }, { headers: { "Cache-Control": "public, max-age=3600" } });
    }
    if (url === "https://oauth2.googleapis.com/token") return Response.json({ access_token: "test-access", expires_in: 3600 });
    const admin = url.match(/^https:\/\/identitytoolkit\.googleapis\.com\/v1\/projects\/prospect-horizon(\/accounts(?::\w+)?)$/);
    if (admin) {
      const j = JSON.parse(body);
      if (admin[1] === "/accounts:lookup") {
        const user = j.localId ? seen.users[j.localId[0]] : Object.values(seen.users).find((u) => u.email === j.email[0]);
        return Response.json(user ? { users: [user] } : {});
      }
      if (admin[1] === "/accounts") {
        const id = `uid-created-${seen.created.length + 1}`;
        seen.users[id] = { localId: id, email: j.email, validSince: "0" };
        seen.created.push(j);
        return Response.json({ localId: id });
      }
      if (admin[1] === "/accounts:sendOobCode") {
        return Response.json({
          email: j.email,
          oobLink: `https://${PROJECT}.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=CODE123&apiKey=k&lang=en`,
        });
      }
      if (admin[1] === "/accounts:update") {
        seen.updates.push(j);
        return Response.json({ localId: j.localId });
      }
    }
    // Anthropic's API, for reading lease PDFs. claudeAnswer: { found } (the JSON Claude gives back, or text),
    // { status, type } for an error, or { stop_reason } for a reply that stopped early.
    if (url.startsWith("https://api.anthropic.com/v1/messages")) {
      const request = JSON.parse(body);
      seen.claude.push({ url, headers: new Headers(init.headers), body: request });
      const a = seen.claudeAnswer;
      if (a.status) return Response.json({ type: "error", error: { type: a.type || "api_error", message: "test" } }, { status: a.status });
      const text = typeof a.found === "string" ? a.found : JSON.stringify(a.found);
      return Response.json({
        id: "msg_test", type: "message", role: "assistant", model: request.model,
        content: [{ type: "thinking", thinking: "", signature: "sig" }, { type: "text", text }],
        stop_reason: a.stop_reason || "end_turn", stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 },
      });
    }
    if (url === "https://api.resend.com/emails") {
      seen.emails.push(JSON.parse(body));
      return Response.json({ id: "email-test" });
    }
    if (url.startsWith(`https://${PROJECT}.firebaseapp.com/__/auth/`)) return new Response("Firebase's page", { status: 200 });
    throw new Error(`The test didn't expect a request to ${url}`);
  });
  return seen;
}

export const firebaseUser = (uid, email = OWNER_EMAIL, extra = {}) => ({ localId: uid, email, validSince: "0", ...extra });

// Calls the Worker directly and waits for its background work (emails) to finish. envOverride changes settings for
// one call, for example a missing secret.
// raw sends bytes as the body (a file upload), with any extra headers.
export async function call(path, { method = "GET", body, raw, headers: extra = {}, cookie, origin, envOverride = {} } = {}) {
  const headers = { ...extra };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  if (origin) headers.Origin = origin;
  const payload = raw !== undefined ? raw : body === undefined ? undefined : JSON.stringify(body);
  const request = new Request(SITE + path, { method, headers, body: payload });
  const ctx = createExecutionContext();
  const res = await worker.fetch(request, { ...env, ...envOverride }, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}

export async function resetPortal() {
  forgetFirebaseKeys();
  forgetGoogleTokens();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM tenant_invites"),
    env.DB.prepare("DELETE FROM tenants"),
    env.DB.prepare("DELETE FROM lease_reads"),
    env.DB.prepare("DELETE FROM lease_files"),
    env.DB.prepare("DELETE FROM leases"),
    env.DB.prepare("DELETE FROM properties"),
    env.DB.prepare("DELETE FROM portal_sessions"),
    env.DB.prepare("DELETE FROM portal_links"),
    env.DB.prepare("DELETE FROM accounts"),
    env.DB.prepare("DELETE FROM owners"),
  ]);
  await env.DB.prepare("INSERT INTO owners (email, first_name) VALUES (?, 'Pat')").bind(OWNER_EMAIL).run();
}

// Signs in as the seeded owner and gives back the cookie ("ph_portal=…").
export async function signInOwner(claims = {}) {
  const res = await call("/api/portal/session", { method: "POST", body: { idToken: await idToken(claims), as: "owner" } });
  if (res.status !== 200) throw new Error(`Sign-in failed: ${res.status}`);
  return res.headers.get("Set-Cookie").split(";")[0];
}

// A password link's proof (the p= code), saved the way the Worker saves it.
export async function saveProof(email = OWNER_EMAIL, minutes = 60) {
  const proof = "proof".padEnd(43, "x") + Math.random().toString(36).slice(2, 8);
  await env.DB.prepare("INSERT INTO portal_links (purpose, email, token_hash, expires_at) VALUES ('password', ?, ?, ?)")
    .bind(email, await sha256hex(proof), new Date(Date.now() + minutes * 60000).toISOString()).run();
  return proof;
}
