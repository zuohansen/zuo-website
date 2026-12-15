import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button as AriaButton, Dialog, Form, Heading, Link, Modal, ModalOverlay } from "react-aria-components";
import { Button } from "../components/Button";
import { FormStatus, InputField } from "../components/fields";
import { track } from "../lib/analytics";
import { OPEN_LOGIN, type LoginKind } from "../lib/login";
import { fieldError, PHONE_HREF, PHONE_TEXT, type Rule } from "./bottom/shared";

// The owner and tenant log-in box. Accounts aren't open yet: it checks the two fields, clears the password, says so,
// and sends and keeps nothing. Opened by `openLogin("owner" | "tenant")` from the header.

type Name = "username" | "password";
const RULES: Record<Name, Rule> = {
  username: { required: true, msg: "Enter your email address.", check: "email" },
  password: { required: true, msg: "Enter your password." },
};

export default function LoginDialog() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<LoginKind>("owner");
  // The typed values and messages stay while the box is closed, as they did in the old <dialog>.
  const [values, setValues] = useState<Record<Name, string>>({ username: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<Name, string>>>({});
  const [status, setStatus] = useState("");
  const inputs = useRef<Partial<Record<Name, HTMLInputElement | null>>>({});

  useEffect(() => {
    const onOpen = (event: Event) => {
      setKind((event as CustomEvent<LoginKind>).detail === "tenant" ? "tenant" : "owner");
      setStatus("");
      setOpen(true);
    };
    window.addEventListener(OPEN_LOGIN, onOpen);
    return () => window.removeEventListener(OPEN_LOGIN, onOpen);
  }, []);

  const bind = (name: Name) => ({
    name,
    value: values[name],
    onChange: (v: string) => setValues((s) => ({ ...s, [name]: v })),
    onBlur: () => {
      if (values[name].trim() || errors[name]) setErrors((e) => ({ ...e, [name]: fieldError(values[name], RULES[name]) }));
    },
    error: errors[name],
    inputRef: (el: HTMLInputElement | null) => {
      inputs.current[name] = el;
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = { username: fieldError(values.username, RULES.username), password: fieldError(values.password, RULES.password) };
    setErrors(next);
    const firstBad = (["username", "password"] as const).find((n) => next[n]);
    if (firstBad) {
      setStatus("");
      inputs.current[firstBad]?.focus();
      return;
    }
    setValues((s) => ({ ...s, password: "" }));
    setStatus(
      `${kind === "tenant" ? "Tenant" : "Owner"} accounts aren't open yet, so we can't log you in. Nothing you typed was sent or saved.`,
    );
    track("login_tried", { account: kind });
  }

  // Sized like the old <dialog>: min(440px, 100% - 32px) wide, and never wider or taller than the browser's own
  // dialog limit (100% - 2em - 6px), so on a 390px phone it is 352px wide.
  return (
    <ModalOverlay
      isOpen={open}
      onOpenChange={setOpen}
      className="fixed inset-0 z-50 flex items-center justify-center bg-house/60"
    >
      <Modal className="login-dialog max-h-[calc(100%-2em-6px)] w-[min(440px,calc(100%-32px))] max-w-[calc(100%-2em-6px)] overflow-auto rounded-[16px] border-0 bg-card p-0 text-ink shadow-[0_40px_80px_-30px_color-mix(in_srgb,var(--house)_60%,transparent)]">
        <Dialog id="login" aria-labelledby="login-title" className="outline-none">
          {({ close }) => (
            <div className="login-inner grid gap-[16px] p-[28px]">
              <div className="login-head flex items-start justify-between gap-[16px]">
                <Heading slot="title" id="login-title" className="text-[1.5rem]">
                  {`Log in to your ${kind} account`}
                </Heading>
                <AriaButton
                  className="login-close -mt-[8px] -mr-[10px] grid h-[44px] w-[44px] flex-none cursor-pointer place-items-center rounded-[8px] border-0 bg-transparent p-0 text-muted hover:bg-tint hover:text-ink"
                  id="login-close"
                  aria-label="Close"
                  onPress={close}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </AriaButton>
              </div>
              <Form
                className="login-form grid gap-[14px]"
                id="login-form"
                aria-labelledby="login-title"
                validationBehavior="aria"
                onSubmit={onSubmit}
              >
                <InputField id="l-email" label="Email" type="email" autoComplete="username" autoFocus isRequired {...bind("username")} />
                <InputField id="l-pass" label="Password" type="password" autoComplete="current-password" isRequired {...bind("password")} />
                <Button type="submit" variant="lamp" trackCta ctaPlace="login" className="w-full">
                  Log in
                </Button>
                <FormStatus id="login-status" compact>
                  {status}
                </FormStatus>
              </Form>
              {kind === "owner" ? (
                <p id="login-owner-note" className="text-muted">
                  New to Prospect Horizon Properties?{" "}
                  <Link href="#contact" id="login-cta" onPress={close}>
                    Tell us about your property
                  </Link>
                  .
                </p>
              ) : (
                <p id="login-tenant-note" className="text-muted">
                  Questions? Text or call <a href={PHONE_HREF} className="whitespace-nowrap">{PHONE_TEXT}</a>.
                </p>
              )}
            </div>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
