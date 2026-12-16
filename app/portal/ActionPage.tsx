// /account/action: where the links we email land. A "set your password" link (mode=resetPassword) shows the new
// password form; a "confirm your email" link (mode=verifyEmail) confirms it. The address holds a one-time code, so
// the page takes it out of the address bar first. This page loads no analytics.

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Form, Link as AriaLink } from "react-aria-components";
import { Button, LinkButton } from "../components/Button";
import { Card } from "../components/Card";
import { InputField } from "../components/fields";
import { NightPage, nightCopyClass, nightH1Class } from "../components/NightPage";
import { StatusMessage } from "../components/StatusMessage";
import { track } from "../lib/analytics";
import { firebaseMessage, loadFirebase, startSession, type Firebase } from "./firebase";
import { PasswordField, busyClass, noStatus, phoneLinkClass, portalCardClass, portalFormClass, type Status } from "./shared";

type View = "loading" | "reset" | "done" | "problem";
type Link = { to: "owners" | "tenants"; as: "owner" | "tenant"; code: string; proof: string };

export function ActionPage() {
  const [view, setView] = useState<View>("loading");
  const [problemText, setProblemText] = useState("");
  const [newLink, setNewLink] = useState("/owners#reset");
  const [doneTitle, setDoneTitle] = useState("Done");
  const [doneText, setDoneText] = useState<ReactNode>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [status, setStatus] = useState<Status>(noStatus);
  const [busy, setBusy] = useState(false);

  const link = useRef<Link | null>(null);
  const firebase = useRef<Firebase | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const problemRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const mode = params.get("mode");
    const code = params.get("oobCode") || "";
    const proof = params.get("p") || "";
    const to = params.get("to") === "tenants" ? "tenants" : "owners";
    const as = to === "tenants" ? "tenant" : "owner";
    link.current = { to, as, code, proof };
    // The address holds a one-time code: take it out of the address bar before anything else can read it. The
    // router's own entry is kept, so the back button still works.
    history.replaceState(history.state, "", location.pathname);

    const problem = (message: string) => {
      flushSync(() => {
        setProblemText(message);
        setNewLink(`/${to}#reset`);
        setView("problem");
      });
      problemRef.current?.focus();
    };
    let stop = false;

    (async () => {
      // As before, nothing shows but "Checking your link…" until Firebase's SDK has loaded.
      const fb = await loadFirebase();
      if (stop) return;
      firebase.current = fb;
      if (!code) return problem("This link isn't complete. Copy the whole link from the email, or get a new one.");

      if (mode === "verifyEmail") {
        try {
          await fb.sdk.applyActionCode(fb.auth, code);
          setDoneTitle("Your email is confirmed");
          setDoneText(
            <>
              You can now <AriaLink href={`/${to}`}>sign in</AriaLink>.
            </>,
          );
          setView("done");
        } catch (err) {
          problem(`${firebaseMessage(err)} You can get a new link.`);
        }
        return;
      }
      if (mode !== "resetPassword") return problem("This link isn't one we use. Please get a new one.");

      let address: string;
      try {
        address = await fb.sdk.verifyPasswordResetCode(fb.auth, code);
      } catch (err) {
        return problem(`${firebaseMessage(err)} Links work once, for 60 minutes.`);
      }
      if (stop) return;
      flushSync(() => {
        setEmail(address);
        setView("reset");
      });
      passwordRef.current?.focus();
    })().catch(() => {});
    return () => {
      stop = true;
    };
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fb = firebase.current;
    const l = link.current;
    if (!fb || !l) return;
    const msg = password.length >= 8 ? "" : "Use at least 8 characters.";
    setPasswordError(msg);
    if (msg) {
      passwordRef.current?.focus();
      return;
    }
    setBusy(true);
    setStatus({ message: "Saving…", kind: "working" });
    try {
      await fb.sdk.confirmPasswordReset(fb.auth, l.code, password);
      const cred = await fb.sdk.signInWithEmailAndPassword(fb.auth, email, password);
      setPassword("");
      const result = await startSession(fb, cred.user, l.as, l.proof);
      if (result.ok) {
        track("portal_password_set", { role: l.as });
        location.replace(result.home ?? "");
        return;
      }
      // The password is saved even when the session can't start (for example, no tenancy yet).
      setDoneTitle("Your password is saved");
      setDoneText(
        <>
          {result.message || "Please sign in."} <AriaLink href={`/${l.to}`}>Go to sign-in</AriaLink>.
        </>,
      );
      setView("done");
    } catch (err) {
      setStatus({ message: firebaseMessage(err), kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <NightPage titleId="a-title" analytics={false} mainProps={{ "data-portal": "action" }}>
        <div className={nightCopyClass}>
          <h1 id="a-title" className={nightH1Class}>
            Your account
          </h1>
          <p>
            Questions? Text or call{" "}
            <AriaLink href="sms:+14704704669" className={phoneLinkClass}>
              (470) 470-4669
            </AriaLink>
            .
          </p>
        </div>
        <Card className={portalCardClass} id="a-loading" hidden={view !== "loading"}>
          <p role="status">Checking your link…</p>
        </Card>
        <Card className={portalCardClass} id="a-reset" title="Set your password" hidden={view !== "reset"}>
          <Form className={portalFormClass} id="a-form" validationBehavior="aria" onSubmit={onSubmit}>
            <InputField id="a-email" name="email" type="email" label="Email" autoComplete="username" isReadOnly value={email} />
            <PasswordField
              id="a-password"
              name="new-password"
              label="New password"
              autoComplete="new-password"
              minLength={8}
              isRequired
              hint="At least 8 characters."
              value={password}
              onChange={setPassword}
              error={passwordError}
              inputRef={passwordRef}
            />
            <Button variant="lamp" type="submit" className={`btn-wide w-full justify-self-stretch ${busyClass}`} isDisabled={busy}>
              Save password and sign in
            </Button>
          </Form>
          <StatusMessage id="a-status" kind={status.kind ?? "error"}>
            {status.message}
          </StatusMessage>
        </Card>
        <Card className={portalCardClass} id="a-done" title={doneTitle} titleId="a-done-title" tabIndex={-1} hidden={view !== "done"}>
          <p id="a-done-text">{doneText}</p>
        </Card>
        <Card className={portalCardClass} id="a-problem" title="This link didn't work" tabIndex={-1} ref={problemRef} hidden={view !== "problem"}>
          <p id="a-problem-text">{problemText}</p>
          <p>
            <LinkButton variant="lamp" id="a-new-link" href={newLink}>
              Get a new link
            </LinkButton>
          </p>
        </Card>
    </NightPage>
  );
}
