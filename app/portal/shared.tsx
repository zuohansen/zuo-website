// What the portal's pages share: the night "contact" layout (copy on the left, cards on the right), the card and
// heading styles, the status line, the password box with its Show button, and the email check.

import type { ReactNode, Ref } from "react";
import { FieldError, Input, Label, Text, TextField, ToggleButton, type TextFieldProps } from "react-aria-components";
import { useState } from "react";
import { buttonClass } from "../components/Button";
import { formCardClass } from "../components/fields";
import { SimpleHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { Wrap } from "../components/Wrap";

/** PostHog on /owners and /tenants, as before: recordings block the whole page and nothing anyone types is
 *  recorded; automatic click capture is off. Events carry no names, emails or amounts. /account/action has none. */
export const PORTAL_ANALYTICS = {
  session_recording: { maskAllInputs: true, blockSelector: "main" },
  capture_performance: false,
  autocapture: false,
};

export type Portal = "owner" | "tenant" | "action";

/** The page frame: simple header, <main> (marked with which portal page it is), the footer the vendor pages use. */
export function PortalFrame({ portal, children }: { portal: Portal; children: ReactNode }) {
  return (
    <>
      <SimpleHeader />
      <main data-portal={portal}>{children}</main>
      <SiteFooter variant="vendor-pages" />
    </>
  );
}

/** The night section (old `.contact.portal` with `.form-wrap`). */
export function PortalSection({
  id,
  titleId,
  hidden,
  children,
}: {
  id?: string;
  titleId: string;
  hidden?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      hidden={hidden}
      aria-labelledby={titleId}
      className="contact portal min-h-[calc(100vh-var(--header-h))] bg-night py-[clamp(64px,9vw,120px)] text-night-ink"
    >
      <Wrap className="form-wrap grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-start gap-[clamp(28px,5vw,72px)] max-[881px]:grid-cols-[minmax(0,1fr)]">
        {children}
      </Wrap>
    </section>
  );
}

/** The old `.portal .contact-copy`: night text beside the card, amber links. */
export const portalCopyClass =
  "contact-copy grid min-w-0 gap-[18px] [&>p]:text-t1 [&>p]:leading-[1.5] [&>p]:text-night-muted [&_a]:text-lamp";

/** The old `.portal h1`. */
export const portalH1Class = "text-t3 leading-[1.1]";

/** The old `.portal .lead-form`: the card, with smaller h2s, no focus ring when focused by script, links in the
 *  card's ink. Buttons in it sit at the start unless they are wide. */
export const portalCardClass = `lead-form ${formCardClass} focus:outline-none [&_h2]:text-t2 [&_a:not(.btn)]:text-inherit`;

/** The old `.portal-form`. */
export const portalFormClass = "portal-form grid gap-[16px]";

/** The old `.btn:disabled` (portal pages): faded, with a busy cursor. */
export const busyClass = "disabled:cursor-progress disabled:opacity-60";

/** A phone number never breaks across lines. */
export const phoneLinkClass = "whitespace-nowrap";

export type StatusState = "error" | "info";
export type Status = { message: string; state?: StatusState };
export const noStatus: Status = { message: "" };

/** The status line under a form: bold; red for an error, muted while working ("Signing in…"). Announced politely.
 *  As before, the colour mark is there only while there is a message. */
export function PortalStatus({ id, status }: { id: string; status: Status }) {
  return (
    <p
      id={id}
      role="status"
      aria-live="polite"
      data-state={status.message ? (status.state ?? "error") : undefined}
      className="form-status min-h-[1.6em] font-[650] data-[state=error]:text-over data-[state=info]:text-muted"
    >
      {status.message}
    </p>
  );
}

// The shared field look (components/fields.tsx), for the password box, which needs its Show button beside the input.
const fieldClass = "field grid min-w-0 content-start gap-[6px] grid-cols-[minmax(0,1fr)]";
const labelClass = "text-[0.95rem] font-[650]";
const controlClass =
  "w-full min-h-[46px] rounded-[8px] border border-solid border-line bg-paper px-[12px] py-[10px] text-ink placeholder:text-muted aria-invalid:border-over";

/** A password box with a "Show" button (React Aria TextField and ToggleButton). The page passes `error`. */
export function PasswordField({
  id,
  label,
  hint,
  error,
  inputRef,
  isDisabledToggle,
  autoComplete,
  minLength,
  ...props
}: Omit<TextFieldProps, "className" | "children" | "isInvalid" | "validationBehavior" | "type" | "id"> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
  isDisabledToggle?: boolean;
}) {
  const [shown, setShown] = useState(false);
  return (
    <TextField
      {...props}
      id={id}
      type={shown ? "text" : "password"}
      autoComplete={autoComplete}
      minLength={minLength}
      validationBehavior="aria"
      isInvalid={!!error}
      className={fieldClass}
    >
      <Label className={labelClass}>{label}</Label>
      <div className="password-box flex gap-[8px]">
        <Input ref={inputRef} className={`${controlClass} min-w-0 flex-1`} />
        <ToggleButton
          isSelected={shown}
          onChange={setShown}
          isDisabled={isDisabledToggle}
          aria-label="Show password"
          className={`${buttonClass("quiet", "sm")} ${busyClass} min-h-[46px] flex-none`}
        >
          {shown ? "Hide" : "Show"}
        </ToggleButton>
      </div>
      {hint ? (
        <Text slot="description" className="hint text-[0.88rem] text-muted">
          {hint}
        </Text>
      ) : null}
      <FieldError className="err text-[0.88rem] text-over [text-wrap:pretty]">{error}</FieldError>
    </TextField>
  );
}

/** The same email check as the vendor pages and the server. */
export function emailShape(v: string) {
  if (v.length > 254) return false;
  const at = v.lastIndexOf("@");
  if (at < 1) return false;
  const local = v.slice(0, at);
  const domain = v.slice(at + 1);
  if (local.length > 64 || /^\.|\.$|\.\./.test(local)) return false;
  return /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) &&
    /^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/.test(domain);
}

export const checkEmail = (v: string) =>
  !v ? "Enter your email address." : emailShape(v) ? "" : "Enter an email address like name@example.com.";
