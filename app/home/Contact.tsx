import { useEffect, useRef, useState, type FormEvent } from "react";
import { Form } from "react-aria-components";
import { Button } from "../components/Button";
import { Link } from "../components/kit/Link";
import { NightSection, nightCopyClass } from "../components/NightPage";
import {
  FieldRow,
  Fieldset,
  FormStatus,
  InputField,
  PreviewNote,
  PrivacyNote,
  SelectField,
  SpamTrap,
  TextAreaField,
  formCardClass,
  type SelectOption,
} from "../components/fields";
import { track } from "../lib/analytics";
import { canSend } from "../lib/env";
import { localeFromPath } from "../i18n/locale";
import { useMessages } from "../i18n/useMessages";
import { contactMessages } from "../i18n/messages/home/contact";
import { BookIntro } from "./BookIntro";
import { AddressField, type PickedAddress } from "./AddressField";
import { fieldError, PHONE_HREF, PHONE_TEXT, trackOnce, type Rule } from "./bottom/shared";

// The contact section and the owner lead form. Checks, the request and the events are the old script's; the words
// are in app/i18n/messages/home/contact.ts.

type TextName = "first_name" | "last_name" | "street" | "unit" | "city" | "state" | "zip" | "email" | "phone" | "notes";

/** The required fields with a format check, in the order they sit on the page (the order `form_error` lists them in).
 *  Each one's "left empty" message is `required[name]` in the messages. */
const CHECKED: [RequiredName, Rule["check"]][] = [
  ["first_name", undefined],
  ["last_name", undefined],
  ["street", undefined],
  ["city", undefined],
  ["state", undefined],
  ["zip", "zip"],
  ["email", "email"],
  ["phone", "phone"],
];
type RequiredName = "first_name" | "last_name" | "street" | "city" | "state" | "zip" | "email" | "phone";

/** The checks in page order, with the messages in the page's language. */
function rulesFor(required: Record<RequiredName, string>): [TextName, Rule][] {
  return CHECKED.map(([name, check]) => [name, { required: true, msg: required[name], ...(check ? { check } : {}) }]);
}

const EMPTY: Record<TextName, string> = {
  first_name: "",
  last_name: "",
  street: "",
  unit: "",
  city: "",
  state: "",
  zip: "",
  email: "",
  phone: "",
  notes: "",
};

/** The units list; 2, 3 and 4 are plain numbers in every language. */
const unitOptions = (one: string, many: string): SelectOption[] => [
  { id: "1", label: one },
  { id: "2", label: "2" },
  { id: "3", label: "3" },
  { id: "4", label: "4" },
  { id: "5+", label: many },
];

type Status = { state?: "done" | "error"; text: string };

export default function Contact() {
  const t = useMessages(contactMessages);
  const RULES = rulesFor(t.required);
  const RULE = Object.fromEntries(RULES) as Partial<Record<TextName, Rule>>;
  const [values, setValues] = useState(EMPTY);
  const [units, setUnits] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<TextName, string>>>({});
  const [status, setStatus] = useState<Status>({ text: "" });
  // After a lead is sent: their first name, for "Book your intro call" (BookIntro.tsx). null until then.
  const [bookFor, setBookFor] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [live, setLive] = useState(true);
  const pageLoaded = useRef(0);
  const inputs = useRef<Partial<Record<TextName, HTMLInputElement | null>>>({});

  useEffect(() => {
    pageLoaded.current = Date.now();
    setLive(canSend());
  }, []);

  const check = (name: TextName, value: string) => {
    const msg = fieldError(value, RULE[name], t.checks);
    setErrors((e) => ({ ...e, [name]: msg }));
    return msg;
  };

  /** A suggested address was picked: fill in the street, city, state and ZIP code, and clear their messages. */
  const pickAddress = (a: PickedAddress) => {
    setValues((s) => ({ ...s, street: a.street || s.street, city: a.city || s.city, state: a.state || s.state, zip: a.zip || s.zip }));
    setErrors((e) => {
      const next = { ...e };
      for (const k of ["street", "city", "state", "zip"] as const) if (a[k]) next[k] = "";
      return next;
    });
    track("address_suggestion_picked", { country: a.country });
  };

  /** Props for one text field: its value, and the old "check on leaving the field" rule. */
  const bind = (name: TextName) => ({
    name,
    value: values[name],
    onChange: (v: string) => setValues((s) => ({ ...s, [name]: v })),
    onBlur: () => {
      if (values[name].trim() || errors[name]) check(name, values[name]);
    },
    error: errors[name],
    inputRef: (el: HTMLInputElement | null) => {
      inputs.current[name] = el;
    },
  });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const next: Partial<Record<TextName, string>> = {};
    let firstBad: TextName | null = null;
    for (const [name] of RULES) {
      const msg = fieldError(values[name], RULE[name], t.checks);
      next[name] = msg;
      if (msg && !firstBad) firstBad = name;
    }
    setErrors(next);
    if (firstBad) {
      setStatus({ state: "error", text: t.status.fix });
      track("form_error", { fields: RULES.filter(([name]) => next[name]).map(([name]) => name) });
      inputs.current[firstBad]?.focus();
      return;
    }
    const first = values.first_name.trim();
    // Only the state and number of units go to analytics, never names or contact details.
    const leadFacts = { state: values.state.trim().toUpperCase().slice(0, 20), units: units || "not given" };
    if (!live) {
      setStatus({ state: "error", text: t.status.preview });
      return;
    }
    const data: Record<string, unknown> = Object.fromEntries(new FormData(form));
    data.elapsed_ms = Date.now() - pageLoaded.current;
    data.locale = localeFromPath(window.location.pathname);
    setSending(true);
    setStatus({ text: t.status.sending });
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !out.ok) throw new Error(out.error || "Not sent");
      form.reset();
      setValues(EMPTY);
      setUnits(null);
      setErrors({});
      setStatus({ state: "done", text: t.status.thanks(first) });
      setBookFor(first);
      track("form_sent", leadFacts);
    } catch {
      track("form_failed", leadFacts);
      setStatus({ state: "error", text: t.status.failed });
    } finally {
      setSending(false);
    }
  }

  // The first time someone starts filling in the form (not the hidden spam box).
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const onFocusIn = (event: FocusEvent) => {
      if (!(event.target as Element).closest(".trap")) trackOnce("form_started");
    };
    form.addEventListener("focusin", onFocusIn);
    return () => form.removeEventListener("focusin", onFocusIn);
  }, []);

  return (
    <NightSection id="contact" titleId="contact-title" split="lg">
      <div className={nightCopyClass}>
        <h2 id="contact-title">{t.title}</h2>
        <p>{t.intro}</p>
        <p className="contact-phone text-base! text-night-ink!">
          {t.phoneLead}{" "}
          <Link href={PHONE_HREF} variant="lamp" className="-my-2.5 inline-flex min-h-11 items-center whitespace-nowrap font-semibold">
            {PHONE_TEXT}
          </Link>
          {t.phoneEnd}
        </p>
        <div className="next mt-2 grid gap-2.5">
          <h3 className="text-lg">{t.nextTitle}</h3>
          <ol className="next-steps m-0 grid list-decimal gap-1.5 pl-5 text-night-muted">
            {t.nextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      </div>
      <Form
        className={`lead-form ${formCardClass}`}
        id="c-form"
        aria-labelledby="contact-title"
        validationBehavior="aria"
        onSubmit={onSubmit}
        ref={formRef}
      >
        {live ? null : (
          <PreviewNote id="c-preview">{t.previewNote}</PreviewNote>
        )}
        <FieldRow cols={2}>
          <InputField id="c-first" label={t.labels.first} autoComplete="given-name" isRequired {...bind("first_name")} />
          <InputField id="c-last" label={t.labels.last} autoComplete="family-name" isRequired {...bind("last_name")} />
        </FieldRow>
        <Fieldset legend={t.labels.address}>
          <AddressField id="c-street" label={t.labels.street} messages={t.address} enabled={live} onPick={pickAddress} {...bind("street")} />
          <InputField id="c-unit" label={t.labels.unit} labelNote={t.optional} autoComplete="address-line2" {...bind("unit")} />
          <FieldRow cols={3}>
            <InputField id="c-city" label={t.labels.city} autoComplete="address-level2" isRequired {...bind("city")} />
            <InputField id="c-state" label={t.labels.state} autoComplete="address-level1" maxLength={20} isRequired {...bind("state")} />
            <InputField
              id="c-zip"
              label={t.labels.zip}
              autoComplete="postal-code"
              inputMode="numeric"
              maxLength={10}
              isRequired
              {...bind("zip")}
            />
          </FieldRow>
        </Fieldset>
        <FieldRow cols={2}>
          <InputField id="c-email" label={t.labels.email} type="email" autoComplete="email" isRequired {...bind("email")} />
          <InputField id="c-phone" label={t.labels.phone} type="tel" autoComplete="tel" isRequired {...bind("phone")} />
        </FieldRow>
        <FieldRow cols={2}>
          <SelectField
            id="c-units"
            name="units"
            label={t.labels.units}
            labelNote={t.optional}
            placeholder={t.choose}
            options={unitOptions(t.unitsOne, t.unitsMany)}
            value={units}
            onChange={setUnits}
          />
        </FieldRow>
        <TextAreaField
          id="c-notes"
          label={t.labels.notes}
          labelNote={t.optional}
          name="notes"
          maxLength={2000}
          value={values.notes}
          onChange={(v) => setValues((s) => ({ ...s, notes: v }))}
          textAreaProps={{ rows: 3 }}
        />
        <SpamTrap id="c-website" />
        <PrivacyNote>{t.privacy}</PrivacyNote>
        <Button type="submit" variant="lamp" trackCta={contactMessages.en.send} isDisabled={sending} className="justify-self-start">
          {t.send}
        </Button>
        <FormStatus id="c-status" state={status.state}>
          {status.text}
        </FormStatus>
        {bookFor !== null ? <BookIntro first={bookFor} messages={t.book} /> : null}
      </Form>
    </NightSection>
  );
}
