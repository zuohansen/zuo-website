// /owners and /tenants: sign in with email and password or "Continue with Google", ask for a set-your-password
// link, and (once signed in) the portal's home. Each page passes its own words; the behaviour is the same.

import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Form, Link as AriaLink } from "react-aria-components";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { InputField, SpamTrap } from "../components/fields";
import { NightPage, nightCopyClass, nightH1Class } from "../components/NightPage";
import { StatusMessage } from "../components/StatusMessage";
import { wrapClass } from "../components/Wrap";
import { track } from "../lib/analytics";
import { errorCode, firebaseMessage, loadFirebase, startSession, type Firebase, type SessionResult } from "./firebase";
import {
  PasswordField,
  busyClass,
  checkEmail,
  noStatus,
  phoneLinkClass,
  portalCardClass,
  portalFormClass,
  soloLinkClass,
  type Status,
} from "./shared";

export type SignInWords = {
  portal: "owner" | "tenant";
  title: string;
  copy: ReactNode;
  resetIntro: string;
  greeting: string;
  emptyTitle: string;
  emptyText: string;
  /** The signed-in home's content (milestone 2: the owner's leases, the tenant's lease). Shown only once signed in,
   *  so it loads its data only then. Without it, the "will show here" card shows. */
  dashboard?: ReactNode;
};

type View = "loading" | "signin" | "reset" | "reset-done" | "home";
const REDIRECT_FLAG = "ph-google-redirect";

// The "Forgot…" and "Back to sign-in" links switch the card in place, as before: their own address (#reset, #) is
// never followed, whether they're clicked or opened with the keyboard.
const stayHere = (event: MouseEvent<HTMLElement>) => {
  if ((event.target as Element).closest("a")) event.preventDefault();
};

export const GoogleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" className="flex-none">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

export function SignInPage({ words }: { words: SignInWords }) {
  const { portal } = words;
  const [view, setView] = useState<View>("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [status, setStatus] = useState<Status>(noStatus);
  const [busy, setBusy] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetStatus, setResetStatus] = useState<Status>(noStatus);
  const [resetBusy, setResetBusy] = useState(false);
  const [who, setWho] = useState("");
  const [greeting, setGreeting] = useState(words.greeting);

  const firebase = useRef<Firebase | null>(null);
  const pageLoaded = useRef(0);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const resetEmailRef = useRef<HTMLInputElement>(null);
  const trapRef = useRef<HTMLInputElement>(null);
  const resetDoneRef = useRef<HTMLDivElement>(null);
  // The latest email typed in the sign-in form, for handlers that run after an await.
  const emailNow = useRef("");
  emailNow.current = email;

  const openReset = (prefill: string) => {
    flushSync(() => {
      setView("reset");
      if (prefill) setResetEmail(prefill);
    });
    resetEmailRef.current?.focus();
  };

  // What happens after Firebase signs someone in: "ok" (leaving the page), "verify" (the set-your-password form is
  // open) or "error" (the message is showing).
  const afterSignIn = (result: SessionResult, method: "password" | "google"): "ok" | "verify" | "error" => {
    if (result.ok) {
      track("portal_signed_in", { role: portal, method });
      location.replace(result.home || location.pathname);
      return "ok";
    }
    if (result.error === "verify") {
      openReset(emailNow.current.trim());
      setResetStatus({ message: result.message ?? "", kind: "preview" });
      return "verify";
    }
    setStatus({ message: result.message || "We couldn't sign you in. Please try again.", kind: "error" });
    return "error";
  };

  useEffect(() => {
    let stop = false;
    (async () => {
      // As before, nothing shows but "Checking whether you're signed in…" until Firebase's SDK has loaded.
      const fb = await loadFirebase();
      if (stop) return;
      firebase.current = fb;
      pageLoaded.current = Date.now();

      // Back from Google's page after a blocked pop-up.
      if (sessionStorage.getItem(REDIRECT_FLAG) === portal) {
        sessionStorage.removeItem(REDIRECT_FLAG);
        try {
          const result = await fb.sdk.getRedirectResult(fb.auth);
          if (result && result.user) {
            const outcome = afterSignIn(await startSession(fb, result.user, portal), "google");
            if (outcome !== "error") return;
            setView("signin");
            return;
          }
        } catch (err) {
          setView("signin");
          setStatus({ message: firebaseMessage(err), kind: "error" });
          return;
        }
      }

      const me = await fetch("/api/portal/me")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (stop) return;
      if (me && me.ok && (portal === "owner" ? me.owner : me.tenant)) {
        setWho(me.email);
        if (me.first_name) setGreeting(`Welcome, ${me.first_name}`);
        setView("home");
        return;
      }
      if (location.hash === "#reset") openReset("");
      else setView("signin");
    })().catch(() => {});
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fb = firebase.current;
    if (!fb) return;
    const eMsg = checkEmail(email.trim());
    const pMsg = password ? "" : "Enter your password.";
    setEmailError(eMsg);
    setPasswordError(pMsg);
    if (eMsg || pMsg) {
      (eMsg ? emailRef : passwordRef).current?.focus();
      return;
    }
    setBusy(true);
    setStatus({ message: "Signing in…", kind: "working" });
    try {
      const cred = await fb.sdk.signInWithEmailAndPassword(fb.auth, email.trim(), password);
      setPassword("");
      afterSignIn(await startSession(fb, cred.user, portal), "password");
    } catch (err) {
      setStatus({ message: firebaseMessage(err), kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  // No await before signInWithPopup, so the browser still counts the click and allows Google's window.
  const onGoogle = async () => {
    const fb = firebase.current;
    if (!fb) return;
    const provider = new fb.sdk.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    setBusy(true);
    setStatus(noStatus);
    try {
      const cred = await fb.sdk.signInWithPopup(fb.auth, provider);
      afterSignIn(await startSession(fb, cred.user, portal), "google");
    } catch (err) {
      // A blocked pop-up: go to Google's page in this tab instead, and finish when the page comes back.
      const code = errorCode(err);
      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-environment") {
        sessionStorage.setItem(REDIRECT_FLAG, portal);
        await fb.sdk.signInWithRedirect(fb.auth, provider);
        return;
      }
      setStatus({ message: firebaseMessage(err), kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const onReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const msg = checkEmail(resetEmail.trim());
    setResetError(msg);
    if (msg) {
      resetEmailRef.current?.focus();
      return;
    }
    setResetBusy(true);
    setResetStatus({ message: "Sending…", kind: "working" });
    try {
      const res = await fetch("/api/portal/password-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: resetEmail.trim(),
          as: portal,
          company_website: trapRef.current?.value ?? "",
          elapsed_ms: Date.now() - pageLoaded.current,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "");
      setResetStatus(noStatus);
      flushSync(() => setView("reset-done"));
      resetDoneRef.current?.focus();
      track("portal_password_link_requested", { role: portal });
    } catch (err) {
      setResetStatus({
        message: (err instanceof Error && err.message) || "We couldn't send the link. Check your connection and try again.",
        kind: "error",
      });
    } finally {
      setResetBusy(false);
    }
  };

  const onSignOut = async () => {
    await fetch("/api/portal/sign-out", { method: "POST" }).catch(() => {});
    location.replace(location.pathname);
  };

  const home = (
    <section
      className="portal-home min-h-[calc(100vh-var(--header-h))] bg-paper py-10 md:py-16 text-ink"
      id="p-signed-in"
      aria-labelledby="p-greeting"
      hidden={view !== "home"}
    >
      <div className={`wrap ${wrapClass} grid gap-7`} id="p-home">
        <div className="portal-bar flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 id="p-greeting" className="text-h2 leading-tight">
              {greeting}
            </h1>
            <p className="mt-1.5 text-muted [overflow-wrap:anywhere]">
              Signed in as <span id="p-who">{who}</span>
            </p>
          </div>
          <Button variant="quiet" size="sm" type="button" id="p-sign-out" onPress={onSignOut}>
            Sign out
          </Button>
        </div>
        {view === "home" && words.dashboard ? words.dashboard : null}
        <Card kind="empty" className="portal-empty [&_a]:text-ink" title={words.emptyTitle} hidden={!!words.dashboard}>
          <p>{words.emptyText}</p>
          <p>
            Questions? Text or call{" "}
            <AriaLink href="sms:+14704704669" className={phoneLinkClass}>
              (470) 470-4669
            </AriaLink>
            .
          </p>
        </Card>
      </div>
    </section>
  );

  return (
    <NightPage
      titleId="p-title"
      sectionId="p-signed-out"
      hidden={view === "home"}
      mainProps={{ "data-portal": portal }}
      after={home}
    >
      <div className={nightCopyClass}>
        <h1 id="p-title" className={nightH1Class}>
          {words.title}
        </h1>
        {words.copy}
      </div>
      <Card className={portalCardClass} id="p-loading" hidden={view !== "loading"}>
        <p role="status">Checking whether you're signed in…</p>
      </Card>
      <Card className={portalCardClass} id="p-signin" hidden={view !== "signin"}>
        <Form
          className={portalFormClass}
          id="p-password-form"
          validationBehavior="aria"
          aria-labelledby="p-title"
          onSubmit={onSignIn}
        >
          <InputField
            id="p-email"
            name="email"
            type="email"
            label="Email"
            autoComplete="username"
            maxLength={200}
            isRequired
            value={email}
            onChange={setEmail}
            error={emailError}
            inputRef={emailRef}
            inputProps={{ autoCapitalize: "off", spellCheck: "false" }}
          />
          <PasswordField
            id="p-password"
            name="password"
            label="Password"
            autoComplete="current-password"
            isRequired
            value={password}
            onChange={setPassword}
            error={passwordError}
            inputRef={passwordRef}
            isDisabledToggle={busy}
          />
          <Button variant="lamp" type="submit" className={`btn-wide w-full justify-self-stretch ${busyClass}`} isDisabled={busy}>
            Sign in
          </Button>
        </Form>
        <p className="or-line flex items-center gap-3 text-sm text-muted before:flex-1 before:border-t before:border-line before:content-[''] after:flex-1 after:border-t after:border-line after:content-['']">
          <span>or</span>
        </p>
        <Button
          variant="quiet"
          type="button"
          id="p-google"
          className={`btn-google btn-wide w-full justify-self-stretch gap-2.5 bg-card ${busyClass}`}
          isDisabled={busy}
          onPress={onGoogle}
        >
          <GoogleLogo />
          Continue with Google
        </Button>
        <StatusMessage id="p-status" kind={status.kind ?? "error"}>
          {status.message}
        </StatusMessage>
        <p onClickCapture={stayHere}>
          <AriaLink href="#reset" id="p-forgot" className={soloLinkClass} onPress={() => openReset(email.trim())}>
            Forgot your password, or signing in for the first time?
          </AriaLink>
        </p>
      </Card>
      <Card className={portalCardClass} id="p-reset" title="Set your password" hidden={view !== "reset"}>
        <p>{words.resetIntro}</p>
        <Form className={portalFormClass} id="p-reset-form" validationBehavior="aria" onSubmit={onReset}>
          <InputField
            id="p-reset-email"
            name="email"
            type="email"
            label="Email"
            autoComplete="email"
            maxLength={200}
            isRequired
            value={resetEmail}
            onChange={setResetEmail}
            error={resetError}
            inputRef={resetEmailRef}
            inputProps={{ autoCapitalize: "off", spellCheck: "false" }}
          />
          <SpamTrap id="p-website" inputRef={trapRef} />
          <Button variant="lamp" type="submit" className={`justify-self-start ${busyClass}`} isDisabled={resetBusy}>
            Email me a link
          </Button>
        </Form>
        <StatusMessage id="p-reset-status" kind={resetStatus.kind ?? "error"}>
          {resetStatus.message}
        </StatusMessage>
        <p onClickCapture={stayHere}>
          <AriaLink
            href="#"
            id="p-back"
            className={soloLinkClass}
            onPress={() => {
              flushSync(() => setView("signin"));
              emailRef.current?.focus();
            }}
          >
            Back to sign-in
          </AriaLink>
        </p>
      </Card>
      <Card className={portalCardClass} id="p-reset-done" title="Check your email" tabIndex={-1} ref={resetDoneRef} hidden={view !== "reset-done"}>
        <p>
          If that email has an account with us, we sent it a link from accounts@prospecthorizon.properties. The link
          works once, for 60 minutes.
        </p>
        <p>It can take a minute to arrive. If you don't see it, check your spam folder.</p>
      </Card>
    </NightPage>
  );
}
