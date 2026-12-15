// The tenant portal's pages in the browser: /owners, /tenants and /account/action (each says which in
// <body data-portal="...">). Every screen is ours (Hansen, 2026-12-14). The pages call Firebase Authentication's
// functions for passwords and "Continue with Google"; the only screen that isn't ours is Google's own account
// chooser. Right after signing in, the page swaps Firebase's signed pass for our own session (/api/portal/session)
// and signs out of Firebase, so our session cookie is the only sign-in kept.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  initializeAuth, browserSessionPersistence, browserPopupRedirectResolver, signInWithEmailAndPassword,
  GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, verifyPasswordResetCode,
  confirmPasswordReset, applyActionCode,
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

// Firebase's settings for web pages. They name the project and aren't secret; Firebase accepts sign-ins only from
// the site's own addresses (its "authorized domains").
const FIREBASE = {
  apiKey: "AIzaSyBGKFBKA9DPdh76gCmIoDEJGP_aT1ei-58",
  authDomain: "prospect-horizon.firebaseapp.com",
  projectId: "prospect-horizon",
  appId: "1:373958578204:web:db221d43cddc7e87c04fd9",
  messagingSenderId: "373958578204",
};
// On the real site and staging, Google's sign-in runs through our own address (/__/auth/, passed through by the
// Worker), so Google's screen names prospecthorizon.properties. Elsewhere (a Mac running the site) it uses Firebase's.
const ourSite = /(^|\.)prospecthorizon\.properties$/.test(location.hostname);
const app = initializeApp({ ...FIREBASE, authDomain: ourSite ? location.host : FIREBASE.authDomain });
const auth = initializeAuth(app, { persistence: browserSessionPersistence, popupRedirectResolver: browserPopupRedirectResolver });

const $ = (id) => document.getElementById(id);
const portal = document.body.dataset.portal; // "owner", "tenant" or "action"
const track = (name, props) => { if (window.posthog && window.posthog.capture) window.posthog.capture(name, props || {}); };
const REDIRECT_FLAG = "ph-google-redirect";

const WRONG_PASSWORD = "That email and password don't match. Try again, or set a new password.";
const FIREBASE_MESSAGES = {
  "auth/invalid-credential": WRONG_PASSWORD,
  "auth/invalid-login-credentials": WRONG_PASSWORD,
  "auth/wrong-password": WRONG_PASSWORD,
  "auth/user-not-found": WRONG_PASSWORD,
  "auth/invalid-email": "Enter an email address like name@example.com.",
  "auth/missing-password": "Enter your password.",
  "auth/user-disabled": "This account is turned off. Text or call (470) 470-4669.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes, or set a new password.",
  "auth/network-request-failed": "Check your connection and try again.",
  "auth/weak-password": "Choose a longer password: at least 8 characters.",
  "auth/expired-action-code": "This link has expired.",
  "auth/invalid-action-code": "This link was already used, or it isn't complete.",
  "auth/popup-closed-by-user": "",
  "auth/cancelled-popup-request": "",
  "auth/user-cancelled": "",
};
const firebaseMessage = (err) => {
  const code = err && err.code;
  return code in FIREBASE_MESSAGES ? FIREBASE_MESSAGES[code] : "We couldn't sign you in. Please try again.";
};

function setStatus(el, message, state = "error") {
  el.textContent = message || "";
  if (message) el.dataset.state = state;
  else delete el.dataset.state;
}

// Swaps Firebase's pass for our session, then signs out of Firebase. Gives back the Worker's answer.
async function startSession(user, as, proof) {
  let status = 0;
  let data = {};
  try {
    const idToken = await user.getIdToken();
    const res = await fetch("/api/portal/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(proof ? { idToken, as, proof } : { idToken, as }),
    });
    status = res.status;
    data = await res.json().catch(() => ({}));
  } catch {
    data = { message: "Check your connection and try again." };
  } finally {
    await signOut(auth).catch(() => {});
  }
  return { ok: status === 200 && data.ok === true, status, ...data };
}

// The same email check as the vendor pages and the server.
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

// The box's error line is the one of its aria-describedby IDs that ends in "-err" (a box can also point at a hint).
function fieldError(input, message) {
  const err = $((input.getAttribute("aria-describedby") || "").split(/\s+/).find((id) => id.endsWith("-err")));
  err.textContent = message;
  err.hidden = !message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
  return !message;
}

const checkEmail = (input) => {
  const v = input.value.trim();
  return fieldError(input, !v ? "Enter your email address." : emailShape(v) ? "" : "Enter an email address like name@example.com.");
};

// "Show" buttons next to password boxes.
document.querySelectorAll("[data-show-password]").forEach((button) => {
  const input = $(button.dataset.showPassword);
  button.addEventListener("click", () => {
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    button.textContent = show ? "Hide" : "Show";
    button.setAttribute("aria-pressed", String(show));
  });
});

/* ---------- /owners and /tenants ---------- */

function showView(name) {
  for (const id of ["p-loading", "p-signin", "p-reset", "p-reset-done", "p-home"]) {
    const el = $(id);
    if (el) el.hidden = id !== name;
  }
  $("p-signed-out").hidden = name === "p-home";
  $("p-signed-in").hidden = name !== "p-home";
}

function showHome(me) {
  $("p-who").textContent = me.email;
  if (me.first_name) $("p-greeting").textContent = `Welcome, ${me.first_name}`;
  showView("p-home");
}

async function afterSignIn(result, method) {
  const status = $("p-status");
  if (result.ok) {
    track("portal_signed_in", { role: portal, method });
    location.replace(result.home || location.pathname);
    return;
  }
  if (result.error === "verify") {
    openReset($("p-email").value.trim());
    setStatus($("p-reset-status"), result.message, "info");
    return;
  }
  setStatus(status, result.message || "We couldn't sign you in. Please try again.");
}

function openReset(email) {
  showView("p-reset");
  if (email) $("p-reset-email").value = email;
  $("p-reset-email").focus();
}

async function signInPage() {
  const busy = (on) => document.querySelectorAll("#p-signin button").forEach((b) => { b.disabled = on; });

  $("p-password-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const okEmail = checkEmail($("p-email"));
    const okPassword = fieldError($("p-password"), $("p-password").value ? "" : "Enter your password.");
    if (!okEmail || !okPassword) {
      (okEmail ? $("p-password") : $("p-email")).focus();
      return;
    }
    busy(true);
    setStatus($("p-status"), "Signing in…", "info");
    try {
      const cred = await signInWithEmailAndPassword(auth, $("p-email").value.trim(), $("p-password").value);
      $("p-password").value = "";
      await afterSignIn(await startSession(cred.user, portal), "password");
    } catch (err) {
      setStatus($("p-status"), firebaseMessage(err));
    } finally {
      busy(false);
    }
  });

  $("p-google").addEventListener("click", async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    busy(true);
    setStatus($("p-status"), "");
    try {
      const cred = await signInWithPopup(auth, provider);
      await afterSignIn(await startSession(cred.user, portal), "google");
    } catch (err) {
      // A blocked pop-up: go to Google's page in this tab instead, and finish when the page comes back.
      if (err && (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-environment")) {
        sessionStorage.setItem(REDIRECT_FLAG, portal);
        await signInWithRedirect(auth, provider);
        return;
      }
      setStatus($("p-status"), firebaseMessage(err));
    } finally {
      busy(false);
    }
  });

  $("p-forgot").addEventListener("click", (event) => {
    event.preventDefault();
    openReset($("p-email").value.trim());
  });
  $("p-back").addEventListener("click", (event) => {
    event.preventDefault();
    showView("p-signin");
    $("p-email").focus();
  });

  const pageLoaded = Date.now();
  $("p-reset-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!checkEmail($("p-reset-email"))) { $("p-reset-email").focus(); return; }
    const button = $("p-reset-form").querySelector("button");
    button.disabled = true;
    setStatus($("p-reset-status"), "Sending…", "info");
    try {
      const res = await fetch("/api/portal/password-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: $("p-reset-email").value.trim(),
          as: portal,
          company_website: $("p-website").value,
          elapsed_ms: Date.now() - pageLoaded,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "");
      setStatus($("p-reset-status"), "");
      showView("p-reset-done");
      $("p-reset-done").focus();
      track("portal_password_link_requested", { role: portal });
    } catch (err) {
      setStatus($("p-reset-status"), (err && err.message) || "We couldn't send the link. Check your connection and try again.");
    } finally {
      button.disabled = false;
    }
  });

  $("p-sign-out").addEventListener("click", async () => {
    await fetch("/api/portal/sign-out", { method: "POST" }).catch(() => {});
    location.replace(location.pathname);
  });

  // Back from Google's page after a blocked pop-up.
  if (sessionStorage.getItem(REDIRECT_FLAG) === portal) {
    sessionStorage.removeItem(REDIRECT_FLAG);
    try {
      const result = await getRedirectResult(auth);
      if (result && result.user) {
        await afterSignIn(await startSession(result.user, portal), "google");
        if (!$("p-status").textContent) return;
        showView("p-signin");
        return;
      }
    } catch (err) {
      showView("p-signin");
      setStatus($("p-status"), firebaseMessage(err));
      return;
    }
  }

  const me = await fetch("/api/portal/me").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (me && me.ok && (portal === "owner" ? me.owner : me.tenant)) {
    showHome(me);
    return;
  }
  if (location.hash === "#reset") openReset("");
  else showView("p-signin");
}

/* ---------- /account/action: the links we email ---------- */

async function actionPage() {
  const params = new URLSearchParams(location.search);
  const mode = params.get("mode");
  const code = params.get("oobCode") || "";
  const proof = params.get("p") || "";
  const to = params.get("to") === "tenants" ? "tenants" : "owners";
  const as = to === "tenants" ? "tenant" : "owner";
  const show = (id) => ["a-loading", "a-reset", "a-done", "a-problem"].forEach((v) => { $(v).hidden = v !== id; });
  const problem = (message) => {
    $("a-problem-text").textContent = message;
    $("a-new-link").href = `/${to}#reset`;
    show("a-problem");
    $("a-problem").focus();
  };
  // The address holds a one-time code: take it out of the address bar before anything else can read it.
  history.replaceState(null, "", location.pathname);

  if (!code) return problem("This link isn't complete. Copy the whole link from the email, or get a new one.");

  if (mode === "verifyEmail") {
    try {
      await applyActionCode(auth, code);
      $("a-done-title").textContent = "Your email is confirmed";
      $("a-done-text").innerHTML = `You can now <a href="/${to}">sign in</a>.`;
      show("a-done");
    } catch (err) {
      problem(`${firebaseMessage(err)} You can get a new link.`);
    }
    return;
  }
  if (mode !== "resetPassword") return problem("This link isn't one we use. Please get a new one.");

  let email;
  try {
    email = await verifyPasswordResetCode(auth, code);
  } catch (err) {
    return problem(`${firebaseMessage(err)} Links work once, for 60 minutes.`);
  }
  $("a-email").value = email;
  show("a-reset");
  $("a-password").focus();

  $("a-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = $("a-password").value;
    if (!fieldError($("a-password"), password.length >= 8 ? "" : "Use at least 8 characters.")) {
      $("a-password").focus();
      return;
    }
    const button = $("a-form").querySelector("button");
    button.disabled = true;
    setStatus($("a-status"), "Saving…", "info");
    try {
      await confirmPasswordReset(auth, code, password);
      const cred = await signInWithEmailAndPassword(auth, email, password);
      $("a-password").value = "";
      const result = await startSession(cred.user, as, proof);
      if (result.ok) {
        track("portal_password_set", { role: as });
        location.replace(result.home);
        return;
      }
      // The password is saved even when the session can't start (for example, no tenancy yet).
      $("a-done-title").textContent = "Your password is saved";
      $("a-done-text").innerHTML = `${result.message || "Please sign in."} <a href="/${to}">Go to sign-in</a>.`;
      show("a-done");
    } catch (err) {
      setStatus($("a-status"), firebaseMessage(err));
    } finally {
      button.disabled = false;
    }
  });
}

if (portal === "action") actionPage();
else signInPage();
