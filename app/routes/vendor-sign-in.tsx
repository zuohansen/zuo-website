// /vendors/sign-in: one email box. We email a link that signs the vendor in; the answer is the same whether or not
// we know the email, so the page can't be used to find out who our vendors are.

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Form } from "react-aria-components";
import type { Route } from "./+types/vendor-sign-in";
import type { PageHandle } from "../root";
import { Button } from "../components/Button";
import { InputField, PreviewNote, SpamTrap, formCardClass } from "../components/fields";
import { NightPage, nightCopyClass, nightH1Class } from "../components/NightPage";
import { Card } from "../components/Card";
import { StatusMessage, type StatusKind } from "../components/StatusMessage";
import { track } from "../lib/analytics";
import { canSend } from "../lib/env";
import { VENDOR_ANALYTICS, emailShape } from "../vendor-account/shared";

export const meta: Route.MetaFunction = () => [
  { title: "Sign in to your vendor page · Prospect Horizon Properties" },
  { name: "robots", content: "noindex, nofollow" },
];

export const handle: PageHandle = { analytics: VENDOR_ANALYTICS };

const checkEmail = (v: string) =>
  !v ? "Enter your email address." : emailShape(v) ? "" : "Enter an email address like name@example.com.";

export default function VendorSignIn() {
  const [live, setLive] = useState(true);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [statusKind, setStatusKind] = useState<StatusKind>("working");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const pageLoaded = useRef(0);
  const emailRef = useRef<HTMLInputElement>(null);
  const trapRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    pageLoaded.current = Date.now();
    setLive(canSend());
  }, []);

  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  const onBlur = () => {
    const v = email.trim();
    if (v || error) setError(checkEmail(v));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const v = email.trim();
    const msg = checkEmail(v);
    setError(msg);
    if (msg) {
      emailRef.current?.focus();
      return;
    }
    if (!live) {
      setStatusKind("preview");
      setStatus("This preview isn't connected, so nothing was sent.");
      return;
    }
    setBusy(true);
    setStatusKind("working");
    setStatus("Sending…");
    try {
      const res = await fetch("/api/vendor/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: v, company_website: trapRef.current?.value ?? "", elapsed_ms: Date.now() - pageLoaded.current }),
      });
      if (!res.ok) throw new Error("Not sent");
      setDone(true);
      track("vendor_sign_in_requested", {});
    } catch {
      setStatusKind("error");
      setStatus("We couldn't send the link. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <NightPage titleId="s-title">
      <div className={nightCopyClass}>
        <h1 id="s-title" className={nightH1Class}>Sign in to your vendor page</h1>
        <p>Enter the email you used when you sent your times. We'll email you a link that signs you in. There's no password to remember.</p>
        <p>
          Haven't sent your times yet? <a href="/vendors">Send your times for a job</a>.
        </p>
      </div>
      <Form
        className={`lead-form vendor-form ${formCardClass}`}
        id="s-form"
        validationBehavior="aria"
        aria-labelledby="s-title"
        hidden={done}
        onSubmit={onSubmit}
      >
        {live ? null : (
          <PreviewNote id="s-preview">Preview: this page checks your email, but it isn't connected here, so nothing is sent.</PreviewNote>
        )}
        <InputField
          id="s-email"
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          maxLength={200}
          isRequired
          value={email}
          onChange={setEmail}
          onBlur={onBlur}
          error={error}
          inputRef={emailRef}
          inputProps={{ autoCapitalize: "off", spellCheck: "false" }}
        />
        <SpamTrap id="s-website" inputRef={trapRef} />
        <Button variant="lamp" type="submit" className="justify-self-start" isDisabled={busy}>
          Email me a link
        </Button>
        <StatusMessage id="s-status" kind={statusKind}>{status}</StatusMessage>
      </Form>
      {done ? (
        <Card className="lead-form s-done focus:outline-none" id="s-done" tabIndex={-1} ref={doneRef} title="Check your email">
          <p>If we have that email address, we sent it a link. The link works once, for 30 minutes.</p>
          <p>It can take a minute to arrive. If you don't see it, check your spam folder.</p>
        </Card>
      ) : null}
    </NightPage>
  );
}
