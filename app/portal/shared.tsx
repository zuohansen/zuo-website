// What the portal's pages share: the status kinds, the password box with its Show button, the form and button
// classes, and the email check. The page frame, the card, the status line and the text fields come from
// components/ (NightPage, Card, StatusMessage, kit).

import { useState, type Ref } from "react";
import { TextField, type TextFieldProps } from "../components/kit/TextField";
import { ToggleButton } from "../components/kit/ToggleButton";
import type { StatusKind } from "../components/StatusMessage";

/** PostHog on /owners and /tenants, as before: recordings block the whole page and nothing anyone types is
 *  recorded; automatic click capture is off. Events carry no names, emails or amounts. /account/action has none. */
export const PORTAL_ANALYTICS = {
  session_recording: { maskAllInputs: true, blockSelector: "main" },
  capture_performance: false,
  autocapture: false,
};

export type Portal = "owner" | "tenant" | "action";

/** Extra classes on every portal card (on top of Card): "lead-form" stays as a plain class so PostHog hides it, no
 *  focus ring when focused by script, links in the card's ink. */
export const portalCardClass = "lead-form focus:outline-none [&_a:not(.btn)]:text-inherit";

/** The old `.portal-form`. */
export const portalFormClass = "portal-form grid gap-4";

/** The old `.btn:disabled` (portal pages): faded, with a busy cursor. */
export const busyClass = "disabled:cursor-progress disabled:opacity-60";

/** A link on a line of its own ("Forgot your password…", "Back to sign-in") is a control, so it gets the 44px tap
 *  height every control has on phones. Links inside a sentence stay as they are. */
export const soloLinkClass = "inline-flex min-h-11 items-center";

/** A phone number never breaks across lines. */
export const phoneLinkClass = "whitespace-nowrap";

/** The message under a form: error (red), working (muted, with a spinner: "Signing in…") or preview (a muted note). */
export type Status = { message: string; kind?: Extract<StatusKind, "error" | "working" | "preview"> };
export const noStatus: Status = { message: "" };

/** A password box with a "Show" button: the kit's TextField with the kit's ToggleButton at the end of the box. Same
 *  ids and aria links as before; the page passes `error`. The input is never recorded (PostHog blocks the whole
 *  page). */
export function PasswordField({
  id,
  label,
  hint,
  error,
  inputRef,
  isDisabledToggle,
  ...props
}: Omit<TextFieldProps, "className" | "children" | "isInvalid" | "validationBehavior" | "type" | "id" | "label"> & {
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
      validationBehavior="aria"
      isInvalid={!!error}
      label={label}
      description={hint}
      errorMessage={error}
      inputRef={inputRef}
      endContent={
        <ToggleButton
          isSelected={shown}
          onChange={setShown}
          isDisabled={isDisabledToggle}
          aria-label={shown ? "Hide password" : "Show password"}
          className={`${busyClass} self-stretch rounded-none border-0 border-l-2`}
        >
          {shown ? "Hide" : "Show"}
        </ToggleButton>
      }
    />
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
