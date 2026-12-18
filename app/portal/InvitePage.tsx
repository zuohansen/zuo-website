// /tenants/invite?t=…: where a tenant's emailed invite lands (milestone 2, board card #9). The page checks the link
// (POST /api/portal/invite/check, the code in the body), shows the invited email filled in and locked (C7), and lets
// the tenant create an account with a password or "Continue with Google". Signing up sends the invite's code with
// Firebase's pass (/api/portal/session), which makes the tenant active on the lease. The address holds a one-time
// code, so the page takes it out of the address bar first. This page loads no analytics.

import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { Form, Link as AriaLink } from "react-aria-components";
import { Button, LinkButton } from "../components/Button";
import { Card } from "../components/Card";
import { InputField } from "../components/fields";
import { NightPage, pageCopyClass, nightH1Class } from "../components/NightPage";
import { StatusMessage } from "../components/StatusMessage";
import { errorCode, firebaseMessage, loadFirebase, startSession, type Firebase, type SessionResult, type UserCredential } from "./firebase";
import { GoogleLogo } from "./SignInPage";
import { PasswordField, busyClass, noStatus, phoneLinkClass, portalCardClass, portalFormClass, type Status } from "./shared";

type View = "loading" | "signup" | "problem";
// What a link problem shows: one line saying why, then one action. Without an action of its own, the page's usual
// action shows ("Already joined? Sign in").
type Problem = { why: string; action?: string };

export function InvitePage() {
  const [view, setView] = useState<View>("loading");
  const [problemText, setProblemText] = useState<Problem>({ why: "" });
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [status, setStatus] = useState<Status>(noStatus);
  const [busy, setBusy] = useState(false);
  const code = useRef("");
  const firebase = useRef<Firebase | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const problemRef = useRef<HTMLDivElement>(null);

  const problem = (why: string, action?: string) => {
    flushSync(() => {
      setProblemText({ why, action });
      setView("problem");
    });
    problemRef.current?.focus();
  };

  useEffect(() => {
    code.current = new URLSearchParams(location.search).get("t") || "";
    history.replaceState(history.state, "", location.pathname);
    let stop = false;
    (async () => {
      if (!code.current) return problem("This link is incomplete.", "Copy the whole link from the email.");
      const [fb, res] = await Promise.all([
        loadFirebase(),
        fetch("/api/portal/invite/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ t: code.current }),
        }).catch(() => null),
      ]);
      if (stop) return;
      firebase.current = fb;
      const data = res ? ((await res.json().catch(() => ({}))) as Record<string, string>) : {};
      if (!res || !res.ok || !data.ok) {
        return problem(data.message || "We couldn't check this link.", data.message ? undefined : "Check your connection and refresh the page.");
      }
      flushSync(() => {
        setEmail(data.email);
        setFirstName(data.first_name);
        setView("signup");
      });
      passwordRef.current?.focus();
    })().catch(() => {});
    return () => {
      stop = true;
    };
  }, []);

  const finish = (result: SessionResult) => {
    if (result.ok) {
      location.replace(result.home || "/tenants");
      return;
    }
    if (result.error === "invite_expired") return problem(result.message || "This link has expired.");
    setStatus({ message: result.message || "We couldn't finish setting up your account. Please try again.", kind: "error" });
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fb = firebase.current;
    if (!fb) return;
    const msg = password.length >= 8 ? "" : "Use at least 8 characters.";
    setPasswordError(msg);
    if (msg) {
      passwordRef.current?.focus();
      return;
    }
    setBusy(true);
    setStatus({ message: "Creating your account…", kind: "working" });
    try {
      let cred: UserCredential;
      try {
        cred = await fb.sdk.createUserWithEmailAndPassword(fb.auth, email, password);
      } catch (err) {
        // The email already has an account (for example, from another lease): sign in with its password instead.
        if (errorCode(err) !== "auth/email-already-in-use") throw err;
        try {
          cred = await fb.sdk.signInWithEmailAndPassword(fb.auth, email, password);
        } catch {
          throw new Error("This email already has an account. Enter its password, or use Continue with Google.");
        }
      }
      setPassword("");
      finish(await startSession(fb, cred.user, "tenant", undefined, code.current));
    } catch (err) {
      setStatus({ message: err instanceof Error && !errorCode(err) ? err.message : firebaseMessage(err), kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const onGoogle = async () => {
    const fb = firebase.current;
    if (!fb) return;
    const provider = new fb.sdk.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account", login_hint: email });
    setBusy(true);
    setStatus(noStatus);
    try {
      const cred = await fb.sdk.signInWithPopup(fb.auth, provider);
      finish(await startSession(fb, cred.user, "tenant", undefined, code.current));
    } catch (err) {
      const blocked = errorCode(err) === "auth/popup-blocked";
      const message = blocked ? "Your browser blocked Google's window. Allow pop-ups for this site, then try again." : firebaseMessage(err);
      if (message) setStatus({ message, kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <NightPage titleId="i-title" analytics={false} mainProps={{ "data-portal": "invite" }}>
      <div className={pageCopyClass}>
        <h1 id="i-title" className={nightH1Class}>
          {firstName ? `Welcome, ${firstName}` : "Your invite"}
        </h1>
        <p>Create your account to see your lease and the rent due.</p>
        <p>
          Questions? Text or call{" "}
          <AriaLink href="sms:+14704704669" className={phoneLinkClass}>
            (470) 470-4669
          </AriaLink>
          .
        </p>
      </div>
      <Card className={portalCardClass} hidden={view !== "loading"}>
        <p role="status">Checking your link…</p>
      </Card>
      <Card className={portalCardClass} title="Create your account" hidden={view !== "signup"}>
        <Form className={portalFormClass} validationBehavior="aria" onSubmit={onSubmit}>
          <InputField id="i-email" name="email" type="email" label="Email" autoComplete="username" isReadOnly value={email}
            hint="Your landlord invited this address." />
          <PasswordField id="i-password" name="new-password" label="Choose a password" autoComplete="new-password"
            minLength={8} isRequired hint="At least 8 characters." value={password} onChange={setPassword}
            error={passwordError} inputRef={passwordRef} />
          <Button variant="lamp" type="submit" className={`btn-wide w-full justify-self-stretch ${busyClass}`} isDisabled={busy}>
            Create account
          </Button>
        </Form>
        <p className="flex items-center gap-3 text-sm text-muted before:flex-1 before:border-t before:border-line before:content-[''] after:flex-1 after:border-t after:border-line after:content-['']">
          <span>or</span>
        </p>
        <Button variant="quiet" type="button" className={`btn-google btn-wide w-full justify-self-stretch gap-2.5 bg-card ${busyClass}`}
          isDisabled={busy} onPress={onGoogle}>
          <GoogleLogo />
          Continue with Google
        </Button>
        <StatusMessage kind={status.kind ?? "error"}>{status.message}</StatusMessage>
      </Card>
      <Card className={portalCardClass} title="This link doesn't work" tabIndex={-1} ref={problemRef} hidden={view !== "problem"}>
        <p>{problemText.why}</p>
        {problemText.action ? (
          <p>{problemText.action}</p>
        ) : (
          <p>
            <LinkButton variant="quiet" href="/tenants">Already joined? Sign in</LinkButton>
          </p>
        )}
      </Card>
    </NightPage>
  );
}
