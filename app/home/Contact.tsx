import { useEffect, useRef, useState, type FormEvent } from "react";
import { Form } from "react-aria-components";
import { Button } from "../components/Button";
import { Wrap } from "../components/Wrap";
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
import { fieldError, PHONE_HREF, PHONE_TEXT, trackOnce, type Rule } from "./bottom/shared";

// The contact section and the owner lead form. Checks, messages, the request and the events are the old script's.

type TextName = "first_name" | "last_name" | "street" | "unit" | "city" | "state" | "zip" | "email" | "phone" | "notes";

/** The checks, in the order the fields sit on the page (the order `form_error` lists them in). */
const RULES: [TextName, Rule][] = [
  ["first_name", { required: true, msg: "Enter your first name." }],
  ["last_name", { required: true, msg: "Enter your last name." }],
  ["street", { required: true, msg: "Enter the street address." }],
  ["city", { required: true, msg: "Enter the city." }],
  ["state", { required: true, msg: "Enter the state." }],
  ["zip", { required: true, msg: "Enter the ZIP code.", check: "zip" }],
  ["email", { required: true, msg: "Enter your email address.", check: "email" }],
  ["phone", { required: true, msg: "Enter your phone number.", check: "phone" }],
];
const RULE = Object.fromEntries(RULES) as Partial<Record<TextName, Rule>>;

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

const UNIT_OPTIONS: SelectOption[] = [
  { id: "1", label: "1, a single-family home" },
  { id: "2", label: "2" },
  { id: "3", label: "3" },
  { id: "4", label: "4" },
  { id: "5+", label: "5 or more" },
];

type Status = { state?: "done" | "error"; text: string };

export default function Contact() {
  const [values, setValues] = useState(EMPTY);
  const [units, setUnits] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<TextName, string>>>({});
  const [status, setStatus] = useState<Status>({ text: "" });
  const [sending, setSending] = useState(false);
  const [live, setLive] = useState(true);
  const pageLoaded = useRef(0);
  const inputs = useRef<Partial<Record<TextName, HTMLInputElement | null>>>({});

  useEffect(() => {
    pageLoaded.current = Date.now();
    setLive(canSend());
  }, []);

  const check = (name: TextName, value: string) => {
    const msg = fieldError(value, RULE[name]);
    setErrors((e) => ({ ...e, [name]: msg }));
    return msg;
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
      const msg = fieldError(values[name], RULE[name]);
      next[name] = msg;
      if (msg && !firstBad) firstBad = name;
    }
    setErrors(next);
    if (firstBad) {
      setStatus({ state: "error", text: "Some details need fixing. Check the messages under the fields." });
      track("form_error", { fields: RULES.filter(([name]) => next[name]).map(([name]) => name) });
      inputs.current[firstBad]?.focus();
      return;
    }
    const first = values.first_name.trim();
    // Only the state and number of units go to analytics, never names or contact details.
    const leadFacts = { state: values.state.trim().toUpperCase().slice(0, 20), units: units || "not given" };
    if (!live) {
      setStatus({ state: "done", text: "Thanks, " + first + ". This preview isn't connected yet, so your details were not sent." });
      return;
    }
    const data: Record<string, unknown> = Object.fromEntries(new FormData(form));
    data.elapsed_ms = Date.now() - pageLoaded.current;
    setSending(true);
    setStatus({ text: "Sending…" });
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
      setStatus({ state: "done", text: "Thanks, " + first + ". We have your details, and we'll be in touch soon." });
      track("form_sent", leadFacts);
    } catch {
      track("form_failed", leadFacts);
      setStatus({ state: "error", text: "We couldn't send your details. Check your connection and try again." });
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
    <section className="contact bg-night py-[clamp(64px,9vw,120px)] text-night-ink" id="contact" aria-labelledby="contact-title">
      <Wrap className="form-wrap grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-start gap-[clamp(28px,5vw,72px)] max-[881px]:grid-cols-[minmax(0,1fr)]">
        <div className="contact-copy grid min-w-0 gap-[18px]">
          <h2 id="contact-title">Tell us about your property</h2>
          <p className="text-t1 leading-[1.5] text-night-muted">
            Share a few details, and we'll get in touch about what Prospect Horizon Properties would do for your rental.
          </p>
          <p className="contact-phone text-t0 leading-[1.5] text-night-ink">
            Prefer to talk? Text or call{" "}
            <a
              href={PHONE_HREF}
              className="whitespace-nowrap font-[650] text-lamp no-underline hover:text-lamp-hover hover:underline"
            >
              {PHONE_TEXT}
            </a>
            .
          </p>
          <div className="next mt-[8px] grid gap-[10px]">
            <h3 className="text-[1.05rem]">What happens next</h3>
            <ol className="next-steps m-0 grid list-decimal gap-[6px] pl-[1.3em] text-night-muted">
              <li>We look at your property and how it's managed today.</li>
              <li>We get in touch to talk it through.</li>
              <li>If it's a fit, we send you an agreement to review.</li>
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
            <PreviewNote id="c-preview">
              Preview: this form checks your details, but it isn't connected yet, so nothing is sent.
            </PreviewNote>
          )}
          <FieldRow cols={2}>
            <InputField id="c-first" label="First name" autoComplete="given-name" isRequired {...bind("first_name")} />
            <InputField id="c-last" label="Last name" autoComplete="family-name" isRequired {...bind("last_name")} />
          </FieldRow>
          <Fieldset legend="Property address">
            <InputField id="c-street" label="Street address" autoComplete="address-line1" isRequired {...bind("street")} />
            <InputField id="c-unit" label="Unit or apartment" labelNote="(optional)" autoComplete="address-line2" {...bind("unit")} />
            <FieldRow cols={3}>
              <InputField id="c-city" label="City" autoComplete="address-level2" isRequired {...bind("city")} />
              <InputField id="c-state" label="State" autoComplete="address-level1" maxLength={20} isRequired {...bind("state")} />
              <InputField
                id="c-zip"
                label="ZIP code"
                autoComplete="postal-code"
                inputMode="numeric"
                maxLength={10}
                isRequired
                {...bind("zip")}
              />
            </FieldRow>
          </Fieldset>
          <FieldRow cols={2}>
            <InputField id="c-email" label="Email" type="email" autoComplete="email" isRequired {...bind("email")} />
            <InputField id="c-phone" label="Phone" type="tel" autoComplete="tel" isRequired {...bind("phone")} />
          </FieldRow>
          <FieldRow cols={2}>
            <SelectField
              id="c-units"
              name="units"
              label="Number of units"
              labelNote="(optional)"
              placeholder="Choose"
              options={UNIT_OPTIONS}
              value={units}
              onChange={setUnits}
            />
          </FieldRow>
          <TextAreaField
            id="c-notes"
            label="Anything else we should know?"
            labelNote="(optional)"
            name="notes"
            maxLength={2000}
            value={values.notes}
            onChange={(v) => setValues((s) => ({ ...s, notes: v }))}
            textAreaProps={{ rows: 3 }}
          />
          <SpamTrap id="c-website" />
          <PrivacyNote>We use these details only to get in touch about your property, and we delete them whenever you ask.</PrivacyNote>
          <Button type="submit" variant="lamp" trackCta isDisabled={sending} className="justify-self-start">
            Send
          </Button>
          <FormStatus id="c-status" state={status.state}>
            {status.text}
          </FormStatus>
        </Form>
      </Wrap>
    </section>
  );
}
