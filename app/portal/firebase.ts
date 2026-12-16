// Firebase Authentication in the browser, for the tenant portal's pages (/owners, /tenants, /account/action).
// Every screen is ours (Hansen, 2026-12-14). The pages call Firebase's functions for passwords and "Continue with
// Google"; the only screen that isn't ours is Google's own account chooser. Right after signing in, the page swaps
// Firebase's signed pass for our own session (/api/portal/session) and signs out of Firebase, so our session cookie
// is the only sign-in kept.
//
// Firebase's web SDK comes from Google's CDN, version 13.5.1, as before. It is loaded only in the browser (from an
// effect), never while the pages are built ahead of time.

const SDK = "https://www.gstatic.com/firebasejs/13.5.1";

// Firebase's settings for web pages. They name the project and aren't secret; Firebase accepts sign-ins only from
// the site's own addresses (its "authorized domains"). The Worker checks passes against the same project
// (FIREBASE_PROJECT_ID in wrangler.jsonc; a test checks they match).
export const FIREBASE = {
  apiKey: "AIzaSyBGKFBKA9DPdh76gCmIoDEJGP_aT1ei-58",
  authDomain: "prospect-horizon.firebaseapp.com",
  projectId: "prospect-horizon",
  appId: "1:373958578204:web:db221d43cddc7e87c04fd9",
  messagingSenderId: "373958578204",
};

// The few parts of Firebase's SDK the pages use.
export type FirebaseUser = { getIdToken(): Promise<string> };
export type UserCredential = { user: FirebaseUser };
export type Auth = { readonly __auth: unique symbol };
type GoogleProvider = { setCustomParameters(params: Record<string, string>): void };

export type AuthSdk = {
  signInWithEmailAndPassword(auth: Auth, email: string, password: string): Promise<UserCredential>;
  createUserWithEmailAndPassword(auth: Auth, email: string, password: string): Promise<UserCredential>;
  GoogleAuthProvider: new () => GoogleProvider;
  signInWithPopup(auth: Auth, provider: GoogleProvider): Promise<UserCredential>;
  signInWithRedirect(auth: Auth, provider: GoogleProvider): Promise<never>;
  getRedirectResult(auth: Auth): Promise<UserCredential | null>;
  signOut(auth: Auth): Promise<void>;
  verifyPasswordResetCode(auth: Auth, code: string): Promise<string>;
  confirmPasswordReset(auth: Auth, code: string, password: string): Promise<void>;
  applyActionCode(auth: Auth, code: string): Promise<void>;
};
type AuthModule = AuthSdk & {
  initializeAuth(app: unknown, deps: Record<string, unknown>): Auth;
  browserSessionPersistence: unknown;
  browserPopupRedirectResolver: unknown;
};
type AppModule = { initializeApp(options: Record<string, string>): unknown };

export type Firebase = { auth: Auth; sdk: AuthSdk };

let loading: Promise<Firebase> | null = null;

/** Loads Firebase's SDK once per page and sets up sign-in. Browser only. */
export function loadFirebase(): Promise<Firebase> {
  if (!loading) {
    loading = (async () => {
      const appUrl = `${SDK}/firebase-app.js`;
      const authUrl = `${SDK}/firebase-auth.js`;
      const [{ initializeApp }, sdk] = (await Promise.all([
        import(/* @vite-ignore */ appUrl),
        import(/* @vite-ignore */ authUrl),
      ])) as [AppModule, AuthModule];
      // On the real site and staging, Google's sign-in runs through our own address (/__/auth/, passed through by
      // the Worker), so Google's screen names prospecthorizon.properties. Elsewhere (a Mac running the site) it uses
      // Firebase's.
      const ourSite = /(^|\.)prospecthorizon\.properties$/.test(location.hostname);
      const app = initializeApp({ ...FIREBASE, authDomain: ourSite ? location.host : FIREBASE.authDomain });
      const auth = sdk.initializeAuth(app, {
        persistence: sdk.browserSessionPersistence,
        popupRedirectResolver: sdk.browserPopupRedirectResolver,
      });
      return { auth, sdk };
    })();
  }
  return loading;
}

const WRONG_PASSWORD = "That email and password don't match. Try again, or set a new password.";
const FIREBASE_MESSAGES: Record<string, string> = {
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

export const errorCode = (err: unknown) =>
  err && typeof err === "object" && "code" in err ? String((err as { code: unknown }).code) : "";

/** Firebase's error, in our words ("" when the person closed Google's window themselves). */
export function firebaseMessage(err: unknown) {
  const code = errorCode(err);
  return Object.hasOwn(FIREBASE_MESSAGES, code) ? FIREBASE_MESSAGES[code] : "We couldn't sign you in. Please try again.";
}

export type SessionResult = { ok: boolean; status: number; home?: string; error?: string; message?: string };

/** Swaps Firebase's pass for our session, then signs out of Firebase. Gives back the Worker's answer. The pass goes
 *  only in the request body, never in an address. `proof` is a password link's code; `invite` is a tenant invite
 *  link's code (milestone 2). */
export async function startSession(
  { auth, sdk }: Firebase,
  user: FirebaseUser,
  as: "owner" | "tenant",
  proof?: string,
  invite?: string,
): Promise<SessionResult> {
  let status = 0;
  let data: Record<string, unknown> = {};
  try {
    const idToken = await user.getIdToken();
    const res = await fetch("/api/portal/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, as, ...(proof ? { proof } : {}), ...(invite ? { invite } : {}) }),
    });
    status = res.status;
    data = await res.json().catch(() => ({}));
  } catch {
    data = { message: "Check your connection and try again." };
  } finally {
    await sdk.signOut(auth).catch(() => {});
  }
  return { ...(data as Partial<SessionResult>), ok: status === 200 && data.ok === true, status };
}
