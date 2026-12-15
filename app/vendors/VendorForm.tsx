import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { Form } from "react-aria-components";
import { Button } from "../components/Button";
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
import { REQUIRED, fieldMessage, usPhone, type RequiredField } from "./checks";
import { fetchJobs, jobLabel, place, readInvite, type Invite, type Job } from "./jobs";
import { TimeGrid, bestTagClass } from "./TimeGrid";

// The vendors page's three-step form (the old `#v-form` and its script): your business, your times, review.
// Every step stays in the page (hidden when not current), as before, so Enter in a field still submits the form
// and the checks send the vendor back to the first step with a problem.

const MAX_WINDOWS = 84;
const NONE = "_none"; // the old empty first option ("Choose a job", "Choose")

type Step = 1 | 2 | 3;
type Values = Record<RequiredField | "source" | "notes", string>;
type Status = { msg: string; state?: "done" | "error" };

const SOURCE_OPTIONS: SelectOption[] = [
  { id: NONE, label: "Choose" },
  { id: "thumbtack", label: "Thumbtack" },
  { id: "angi", label: "Angi" },
  { id: "other", label: "Others" },
];

const STEPS = [
  [1, "Your business"],
  [2, "Your times"],
  [3, "Review"],
] as const;

const stepClass = "v-step grid min-w-0 gap-[16px]";
const actionsClass = "v-actions flex flex-wrap items-center gap-[10px]";

export function VendorForm() {
  const [jobs, setJobs] = useState<Job[] | null>(null); // null while loading
  const [slug, setSlug] = useState("");
  const [values, setValues] = useState<Values>({
    job: "", business_name: "", contact_name: "", phone: "", email: "", source: "", notes: "",
  });
  const [errors, setErrors] = useState<Partial<Record<RequiredField, string>>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [gridKey, setGridKey] = useState(0); // a new grid each time a job is picked, as the old renderDays
  const [timesError, setTimesError] = useState("");
  // The time zone and the "Best" key keep their last job's values when no job is picked, as before.
  const [shown, setShown] = useState({ zone: "the job's local time", anyBest: false });
  const [step, setStep] = useState<Step>(1);
  const [done, setDone] = useState(false);
  const [doneName, setDoneName] = useState("");
  const [status, setStatus] = useState<Status>({ msg: "" });
  const [sending, setSending] = useState(false);
  const [live, setLive] = useState(true); // the form sends only where canSend(); checked after the page loads

  const formRef = useRef<HTMLFormElement>(null);
  const jobRef = useRef<HTMLButtonElement>(null);
  const inputRefs = {
    business_name: useRef<HTMLInputElement>(null),
    contact_name: useRef<HTMLInputElement>(null),
    phone: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
  };
  const step2Ref = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const trapRef = useRef<HTMLInputElement>(null);
  const invite = useRef<Invite>({ job: "", k: "" });
  const pageLoaded = useRef(0);
  const started = useRef(false);
  // The latest state, for the async send (which reloads the jobs and then reads them).
  const latest = useRef({ jobs: [] as Job[], slug: "", selected: new Set<string>() });
  latest.current = { jobs: jobs || [], slug, selected };

  const current = (jobs || []).find((j) => j.slug === slug) || null;
  const chosen = (job = current, sel: ReadonlySet<string> = selected) =>
    job ? job.days.flatMap((d) => d.windows.filter((w) => sel.has(w.start)).map((w) => w.start)) : [];

  function pickJob(list: Job[], next: string, keep: ReadonlySet<string> = new Set()) {
    const job = list.find((j) => j.slug === next) || null;
    setSlug(job ? job.slug : "");
    setValues((v) => ({ ...v, job: job ? job.slug : "" }));
    setGridKey((k) => k + 1);
    if (!job) {
      setSelected(new Set());
      return;
    }
    setSelected(new Set(chosen(job, keep)));
    setShown({ zone: job.zone, anyBest: job.days.some((d) => d.windows.some((w) => w.best)) });
  }

  async function loadJobs() {
    const was = latest.current;
    const keep = new Set(chosen(was.jobs.find((j) => j.slug === was.slug) || null, was.selected));
    const list = await fetchJobs(invite.current);
    setJobs(list);
    if (!list.length) {
      pickJob(list, "");
      return;
    }
    const pick = list.find((j) => j.slug === (was.slug || invite.current.job)) || (list.length === 1 ? list[0] : null);
    pickJob(list, pick ? pick.slug : "", keep);
  }

  useEffect(() => {
    pageLoaded.current = Date.now();
    invite.current = readInvite();
    setLive(canSend());
    void loadJobs();
    // The first time anything in the form gets focus (React Aria's Form has no onFocus).
    const form = formRef.current;
    const onFocusIn = () => {
      if (started.current) return;
      started.current = true;
      track("vendor_form_started", {});
    };
    form?.addEventListener("focusin", onFocusIn);
    return () => form?.removeEventListener("focusin", onFocusIn);
  }, []);

  const setValue = (name: keyof Values, value: string) => setValues((v) => ({ ...v, [name]: value }));
  const showError = (name: RequiredField, msg: string) => setErrors((e) => ({ ...e, [name]: msg }));
  const validate = (name: RequiredField, value = values[name]) => {
    const msg = fieldMessage(name, value);
    showError(name, msg);
    return !msg;
  };
  // As before, a field is checked when you leave it, if it has something in it or already shows a problem.
  const onBlur = (name: RequiredField) => () => {
    if (values[name].trim() || errors[name]) validate(name);
    // A valid phone number is rewritten the standard way, like (404) 555-0123.
    if (name === "phone") {
      const tidy = usPhone(values.phone);
      if (tidy) setValue("phone", tidy);
    }
  };

  const focusField = (name: RequiredField) => {
    if (name === "job") jobRef.current?.focus();
    else inputRefs[name].current?.focus();
  };

  function show(n: Step) {
    setStep(n);
    setDone(false);
    setStatus({ msg: "" });
    const form = formRef.current;
    if (form && form.getBoundingClientRect().top < 0) form.scrollIntoView({ block: "start" });
  }

  function checkStep(n: Step) {
    if (n === 1) {
      const bad = (Object.keys(REQUIRED) as RequiredField[]).filter((name) => !validate(name));
      if (!bad.length) return true;
      track("vendor_form_error", { fields: bad });
      setStatus({ msg: "Some details need fixing. Check the messages under the fields.", state: "error" });
      focusField(bad[0]);
      return false;
    }
    if (n === 2) {
      const count = chosen().length;
      const msg = !count ? "Pick at least one window you could arrive in."
        : count > MAX_WINDOWS ? `Pick up to ${MAX_WINDOWS} windows.` : "";
      setTimesError(msg);
      if (!msg) return true;
      track("vendor_form_error", { fields: ["windows"] });
      setStatus({ msg, state: "error" });
      return false;
    }
    return true;
  }

  // The Next, Back and "Send different times" buttons. `from` 9 is the "done" view, as in the old script.
  function go(from: Step | 9, to: Step) {
    if (to > from && !checkStep(from as Step)) return;
    flushSync(() => show(to));
    if (to < from) {
      if (to === 1) jobRef.current?.focus();
      else step2Ref.current?.querySelector<HTMLElement>("select, input, textarea, button")?.focus();
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkStep(1)) { show(1); return; }
    if (!checkStep(2)) { show(2); return; }
    const job = current!;
    const windows = chosen();
    const facts = { job: job.slug, windows: windows.length, source: values.source || "not given" };
    if (!live) {
      setStatus({ msg: "This preview isn't connected, so nothing was sent.", state: "error" });
      return;
    }
    const data = {
      job: job.slug,
      k: job.invited ? invite.current.k : "",
      business_name: values.business_name.trim(),
      contact_name: values.contact_name.trim(),
      phone: values.phone.trim(),
      email: values.email.trim(),
      source: values.source,
      notes: values.notes.trim(),
      windows,
      company_website: trapRef.current?.value ?? "",
      elapsed_ms: Date.now() - pageLoaded.current,
    };
    setSending(true);
    setStatus({ msg: "Sending…" });
    try {
      const res = await fetch("/api/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean; error?: string; fields?: unknown; messages?: Record<string, string>;
      };
      if (res.status === 400 && Array.isArray(out.fields)) {
        const fields = out.fields as string[];
        track("vendor_form_failed", { job: facts.job });
        if (fields.includes("job")) {
          await loadJobs();
          show(1);
          showError("job", "This job is no longer open. Choose another job.");
          setStatus({ msg: "This job is no longer open.", state: "error" });
          return;
        }
        if (fields.includes("windows")) {
          await loadJobs();
          show(2);
          setTimesError("Some of the times you picked have passed. Check your times and send again.");
          setStatus({ msg: "Some of the times you picked have passed.", state: "error" });
          return;
        }
        show(1);
        const said = out.messages || {};
        for (const name of fields) {
          if (Object.hasOwn(REQUIRED, name)) showError(name as RequiredField, said[name] || "Check this and send again.");
        }
        setStatus({ msg: "Some details need fixing. Check the messages under the fields.", state: "error" });
        return;
      }
      if (!res.ok || !out.ok) throw new Error(out.error || "Not sent");
      flushSync(() => {
        setDoneName(values.contact_name.trim().split(/\s+/)[0]);
        setDone(true);
        setStatus({ msg: "" });
      });
      doneRef.current?.focus();
      track("vendor_form_sent", facts);
    } catch {
      track("vendor_form_failed", { job: facts.job });
      setStatus({ msg: "We couldn't send your times. Check your connection and try again.", state: "error" });
    } finally {
      setSending(false);
    }
  }

  // The job list's first option, as the old <select> showed it.
  const jobOptions: SelectOption[] = [
    {
      id: NONE,
      label: jobs === null ? "Loading jobs…" : jobs.length ? "Choose a job" : live ? "No open jobs right now" : "Jobs load on the live site",
    },
    ...(jobs || []).map((j) => ({ id: j.slug, label: jobLabel(j) })),
  ];
  const picked = new Set(chosen());

  return (
    <Form
      ref={formRef}
      className={`lead-form vendor-form ${formCardClass}`}
      id="v-form"
      validationBehavior="aria"
      aria-labelledby="v-title"
      onSubmit={onSubmit}
    >
      {!live ? (
        <PreviewNote id="v-preview">
          Preview: this page checks your details, but it isn't connected here, so nothing is sent.
        </PreviewNote>
      ) : null}
      <ol
        className="v-steps m-0 flex list-none flex-wrap gap-x-[18px] gap-y-[6px] p-0 text-[0.92rem] text-muted"
        id="v-steps"
        aria-label="Steps"
        hidden={done}
      >
        {STEPS.map(([n, label]) => (
          <li
            key={n}
            data-step={n}
            aria-current={!done && step === n ? "step" : undefined}
            className={`group inline-flex items-center gap-[8px] aria-[current=step]:font-[650] aria-[current=step]:text-ink ${n < step ? "v-past" : ""}`}
          >
            <span
              className={`inline-grid h-[26px] w-[26px] place-items-center rounded-full border border-solid border-line text-[0.8rem] font-[650] group-aria-[current=step]:border-lamp group-aria-[current=step]:bg-lamp group-aria-[current=step]:text-lamp-ink ${n < step ? "bg-tint" : ""}`}
            >
              {n}
            </span>
            {label}
          </li>
        ))}
      </ol>

      <div className={stepClass} id="v-step-1" hidden={done || step !== 1}>
        <SelectField
          label="Which job are you responding to?"
          name="job"
          // One column no wider than the form, so a long job name is cut off inside the box on phones, as the
          // old native select did, instead of widening the field. "ph-no-capture": the box is a button showing the
          // job (with the street, for invited vendors), and PostHog's click capture would send a button's text.
          className="ph-no-capture grid-cols-[minmax(0,1fr)]"
          isRequired
          options={jobOptions}
          value={values.job || NONE}
          isDisabled={jobs !== null && !jobs.length}
          buttonRef={jobRef}
          error={errors.job}
          onChange={(id) => {
            const next = !id || id === NONE ? "" : id;
            pickJob(jobs || [], next);
            validate("job", next);
          }}
          onBlur={onBlur("job")}
        />
        {current ? (
          <div className="v-job-card grid gap-[4px] rounded-[10px] bg-tint px-[14px] py-[12px]" id="v-job-card">
            <p className="v-job-title font-[650]">{current.title}</p>
            <p className="v-job-where text-[0.95rem] text-muted">
              {current.invited
                ? `${current.street}, ${place(current)}`
                : `${place(current)}. We'll send the street address with the confirmed visit.`}
            </p>
            {current.access_notes ? (
              <p className="v-job-notes text-[0.95rem] text-muted">{current.access_notes}</p>
            ) : null}
          </div>
        ) : null}
        <FieldRow cols={2}>
          <InputField
            id="v-business"
            label="Business name"
            name="business_name"
            autoComplete="organization"
            isRequired
            maxLength={120}
            value={values.business_name}
            onChange={(v) => setValue("business_name", v)}
            onBlur={onBlur("business_name")}
            error={errors.business_name}
            inputRef={inputRefs.business_name}
          />
          <InputField
            id="v-contact"
            label="Contact person"
            name="contact_name"
            autoComplete="name"
            isRequired
            maxLength={80}
            value={values.contact_name}
            onChange={(v) => setValue("contact_name", v)}
            onBlur={onBlur("contact_name")}
            error={errors.contact_name}
            inputRef={inputRefs.contact_name}
          />
        </FieldRow>
        <FieldRow cols={2}>
          <InputField
            id="v-phone"
            label="Phone"
            labelNote="(U.S. or Canada)"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            isRequired
            maxLength={40}
            value={values.phone}
            onChange={(v) => setValue("phone", v)}
            onBlur={onBlur("phone")}
            error={errors.phone}
            inputRef={inputRefs.phone}
          />
          <InputField
            id="v-email"
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            isRequired
            maxLength={200}
            inputProps={{ autoCapitalize: "off", spellCheck: false }}
            value={values.email}
            onChange={(v) => setValue("email", v)}
            onBlur={onBlur("email")}
            error={errors.email}
            inputRef={inputRefs.email}
          />
        </FieldRow>
        <SelectField
          label="How did you hear about this job?"
          labelNote="(optional)"
          name="source"
          className="grid-cols-[minmax(0,1fr)]"
          options={SOURCE_OPTIONS}
          value={values.source || NONE}
          onChange={(id) => setValue("source", !id || id === NONE ? "" : id)}
        />
        <div className={actionsClass}>
          <Button variant="lamp" onPress={() => go(1, 2)}>Next: your times</Button>
        </div>
      </div>

      <div className={stepClass} id="v-step-2" hidden={done || step !== 2} ref={step2Ref}>
        <Fieldset legend="When could you arrive?" className="times" aria-describedby="v-times-hint v-times-err">
          <p className="v-hint text-[0.95rem] text-muted" id="v-times-hint">
            Tap every 2-hour window that works, in <span id="v-zone">{shown.zone}</span>.{" "}
            <span className="v-best-key" id="v-best-key" hidden={!shown.anyBest}>
              <span className={`${bestTagClass} mr-[4px] inline-block`}>Best</span>marks the tenants' preferred time.
            </span>
          </p>
          <TimeGrid
            key={gridKey}
            days={current ? current.days : []}
            selected={selected}
            onChange={(next) => {
              setSelected(next);
              setTimesError("");
            }}
          />
          <p className="err text-[0.88rem] text-over" id="v-times-err" hidden={!timesError}>
            {timesError}
          </p>
        </Fieldset>
        <TextAreaField
          id="v-notes"
          label="Anything we should know?"
          labelNote="(optional)"
          name="notes"
          maxLength={1000}
          textAreaProps={{ rows: 3, placeholder: "For example: we need attic access, and the visit takes about 45 minutes." }}
          value={values.notes}
          onChange={(v) => setValue("notes", v)}
        />
        <div className={actionsClass}>
          <Button variant="quiet" onPress={() => go(2, 1)}>Back</Button>
          <Button variant="lamp" onPress={() => go(2, 3)}>Next: review</Button>
        </div>
      </div>

      <div className={stepClass} id="v-step-3" hidden={done || step !== 3}>
        <dl
          className="v-review m-0 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-[16px] gap-y-[10px] max-[561px]:grid-cols-[minmax(0,1fr)] max-[561px]:gap-[2px]"
          id="v-review"
        >
          {step === 3 && current ? <Review job={current} values={values} picked={picked} /> : null}
        </dl>
        <PrivacyNote>We use these details only to schedule this visit, and we delete them whenever you ask.</PrivacyNote>
        <div className={actionsClass}>
          <Button variant="quiet" onPress={() => go(3, 2)}>Back</Button>
          <Button variant="lamp" type="submit" isDisabled={sending}>Send my times</Button>
        </div>
      </div>

      <div className={`${stepClass} v-done focus:outline-none`} id="v-done" tabIndex={-1} hidden={!done} ref={doneRef}>
        <h2 id="v-done-title" className="text-t2">{done ? `Thanks, ${doneName}. We have your times.` : "Thanks. We have your times."}</h2>
        <p id="v-done-text">
          {done
            ? current?.invited
              ? "We'll check them against the tenants' schedule and confirm one visit with you."
              : "We'll check them against the tenants' schedule and confirm one visit with you, with the street address."
            : ""}
        </p>
        <p>We emailed you a copy of your times.</p>
        <p>Need to change something? Send your times again, and we'll use the latest ones.</p>
        <div className={actionsClass}>
          <Button variant="quiet" onPress={() => go(9, 2)}>Send different times</Button>
        </div>
      </div>

      <SpamTrap id="v-website" inputRef={trapRef} />
      <FormStatus id="v-status" state={status.state}>{status.msg}</FormStatus>
    </Form>
  );
}

// The review list (the old buildReview): job, business, contact, times by day, and notes if any.
function Review({ job, values, picked }: { job: Job; values: Values; picked: ReadonlySet<string> }) {
  const byDay = job.days
    .map((day) => {
      const labels = day.windows.filter((w) => picked.has(w.start)).map((w) => w.label);
      return labels.length ? `${day.label}: ${labels.join(", ")}` : "";
    })
    .filter(Boolean);
  const rows: [string, string][] = [
    ["Job", `${job.title}, ${job.invited ? job.street + ", " : ""}${place(job)}`],
    ["Business", values.business_name.trim()],
    ["Contact", [values.contact_name.trim(), values.phone.trim(), values.email.trim()].join("\n")],
    [`Times (${job.zone})`, byDay.join("\n")],
  ];
  const notes = values.notes.trim();
  if (notes) rows.push(["Notes", notes]);
  return rows.map(([term, value]) => (
    <Fragment key={term}>
      <dt className="font-[650]">{term}</dt>
      <dd className="m-0 [overflow-wrap:anywhere] whitespace-pre-line max-[561px]:mb-[10px]">{value}</dd>
    </Fragment>
  ));
}
