// The signed-in owner's home on /owners (milestone 2, board card #9). The lease comes first (Hansen, 2026-12-14): the
// owner adds the signed lease as a PDF with its dates and total rent, attaches its property (one of theirs, or a new
// one), then invites the tenants, each with their own monthly share. Since 2026-12-24 (card #27) adding a lease is three
// steps with a progress bar, a screen each, and the page lists the leases with their less used forms closed. The server
// (worker/leases.js) checks everything again; nothing here is trusted. Choosing the PDF also has Claude read it
// (Hansen, 2026-12-18): what it finds fills the empty fields, then the property and the tenants' names, to check.

import { useCallback, useEffect, useId, useRef, useState, type Dispatch, type FormEvent, type ReactNode, type RefObject, type SetStateAction } from "react";
import { useLocation, useNavigate } from "react-router";
import { FileTrigger, Form, Link as AriaLink, isFileDropItem, type DropItem } from "react-aria-components";
import { Button } from "../components/Button";
import { Card, cardTitleClass } from "../components/Card";
import { FieldRow, InputField, SelectField } from "../components/fields";
import { Button as KitButton } from "../components/kit/Button";
import { Checkbox } from "../components/kit/Checkbox";
import { DropZone } from "../components/kit/DropZone";
import { Menu, MenuItem, MenuTrigger } from "../components/kit/Menu";
import { Radio, RadioGroup } from "../components/kit/RadioGroup";
import { Icon } from "../components/Icon";
import { StatusMessage, type StatusKind } from "../components/StatusMessage";
import { track } from "../lib/analytics";
import { COUNTRIES, FIELD_MESSAGES, REGIONS, fieldErrors, leaseDates, money, placeLabel, send } from "./format";
import { busyClass, phoneLinkClass, portalFormClass } from "./shared";

type Property = {
  id: number; unit_label: string; street: string; city: string; region: string; postal_code: string;
  country: "CA" | "US"; currency: "CAD" | "USD"; has_lease: boolean;
};
type LeaseFile = { version: number; file_name: string; size: number; created_at: string };
type Tenant = {
  id: number; first_name: string; last_name: string; email: string; rent_cents: number;
  status: "invited" | "active" | "expired"; invite_expires_at: string | null;
};
/** What was read from the lease PDF, already checked by the server (cleanReading in worker/leases.js). */
type FoundAddress = {
  unit_label: string | null; street: string | null; city: string | null; region: string | null;
  postal_code: string | null; country: "CA" | "US" | null;
};
type FoundTenant = { first_name: string; last_name: string; email: string | null };
type Found = {
  start_date: string | null; end_date: string | null; month_to_month: boolean; total_rent: string | null;
  rent_due_day: number | null; joint: boolean | null; address: FoundAddress | null; tenants: FoundTenant[];
};
type Lease = {
  id: number; property_id: number | null; start_date: string; end_date: string | null; total_rent_cents: number;
  status: "draft" | "active" | "ended"; files: LeaseFile[]; tenants: Tenant[]; shares_cents: number; shares_match: boolean;
  joint: boolean; found: Found | null;
};
type Overview = { properties: Property[]; leases: Lease[] };
/** Adding a lease, one step at a time (Hansen, 2026-12-24): 1 the lease, 2 its property, 3 its tenants. */
type Step = 1 | 2 | 3;
/** Where the steps are. Kept in the browser's history, so its Back button goes back a step; depth counts the steps'
 *  entries, so leaving goes back past all of them at once. */
type Flow = { step: Step; leaseId: number | null; depth: number };
const STEP_NAMES = ["Lease", "Property", "Tenants"] as const;
const STEP_SLUGS = ["lease", "property", "tenants"] as const;
type Note = { message: string; kind: StatusKind };
const none: Note = { message: "", kind: "working" };

const MAX_PDF = 20 * 1024 * 1024;
const subClass = "text-lg font-semibold";
/** A form the owner opened from the Manage menu. */
const panelClass = "rounded-lg bg-tint p-4";
const badgeClass = "inline-flex items-center rounded-full border border-line bg-tint px-2.5 py-0.5 text-sm font-semibold text-ink";

/** Sends a PDF to the server: a new lease (with its details in headers) or a new version of one. */
async function putPdf(path: string, file: File, details: Record<string, string> = {}) {
  try {
    const res = await fetch(path, {
      method: "PUT",
      headers: { "Content-Type": "application/pdf", "X-File-Name": encodeURIComponent(file.name), ...details },
      body: file,
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok && data.ok === true, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "Check your connection and try again." } as Record<string, unknown> };
  }
}

const ordinal = (n: number) =>
  `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const andList = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
const squash = (v: string | null | undefined) => (v || "").toLowerCase().replace(/[^a-z0-9]/g, "");

const pdfProblem = (file: File | null) =>
  !file ? "Choose the signed lease as a PDF." :
  !/\.pdf$/i.test(file.name) && file.type !== "application/pdf" ? `${file.name} isn't a PDF.` :
  file.size > MAX_PDF ? `${file.name} is over 20 MB. The PDF can be up to 20 MB.` : "";

/** A one-file PDF picker: a button, or a file dropped on the box. */
function PdfPicker({ id, label, file, error, onChoose }: {
  id: string; label: string; file: File | null; error: string; onChoose: (f: File | null) => void;
}) {
  const labelId = `${id}-label`;
  const errId = `${id}-err`;
  const drop = async (event: { items: DropItem[] }) => {
    const item = event.items.find(isFileDropItem);
    if (item) onChoose(await item.getFile());
  };
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <span id={labelId} className="text-sm font-semibold">{label}</span>
      <DropZone aria-labelledby={labelId} aria-label="Drop the PDF here" onDrop={drop}
        className={`flex-wrap justify-start gap-3 p-4 text-left ${error ? "border-over" : ""}`}>
        <FileTrigger acceptedFileTypes={[".pdf", "application/pdf"]} onSelect={(list) => onChoose(list?.[0] ?? null)}>
          <KitButton id={id} variant="quiet" aria-labelledby={labelId} aria-describedby={errId}>Choose PDF</KitButton>
        </FileTrigger>
        <span className="min-w-0 truncate">{file ? file.name : "No file chosen"}</span>
      </DropZone>
      <StatusMessage kind="error" id={errId} compact>{error}</StatusMessage>
    </div>
  );
}

export function OwnerDashboard() {
  const [data, setData] = useState<Overview | null>(null);
  const [loadError, setLoadError] = useState("");
  // The line above the leases: "The lease is deleted.", or the invites the steps just sent.
  const [note, setNote] = useState<Note>(none);
  const here = useLocation();
  const navigate = useNavigate();
  const flow = (here.state as { flow?: Flow } | null)?.flow ?? null;
  const addId = useId();
  const load = useCallback(async () => {
    const res = await send("/api/portal/owner", "GET");
    if (res.status === 401) return window.location.replace("/owners");
    if (!res.ok) return setLoadError("We couldn't load your leases. Refresh the page to try again.");
    setLoadError("");
    setData(res.data as unknown as Overview);
  }, []);
  useEffect(() => { void load(); }, [load]);

  // Each step is its own entry in the browser's history, so the browser's Back button goes back one step too.
  const show = (next: Flow, replace = false) =>
    navigate(`?step=${STEP_SLUGS[next.step - 1]}`, { replace, state: { flow: next } });
  const start = (step: Step, leaseId: number | null) => {
    setNote(none);
    show({ step, leaseId, depth: 1 });
  };
  const forward = (leaseId: number) => {
    if (!flow) return;
    // Step 1's entry was made before its lease existed. Note the lease in it, so Back, or a reload there, changes
    // that lease instead of adding another. (The router reads each entry's state afresh when the browser goes back.)
    if (flow.leaseId !== leaseId) {
      const entry = window.history.state ?? {};
      window.history.replaceState({ ...entry, usr: { ...entry.usr, flow: { ...flow, leaseId } } }, "");
    }
    show({ step: (flow.step + 1) as Step, leaseId, depth: flow.depth + 1 });
  };
  const back = () => {
    if (!flow || flow.step === 1) return;
    if (flow.depth > 1) navigate(-1);
    // Opened part-way ("Continue setup"), the step before has no history entry: step back in place.
    else show({ step: (flow.step - 1) as Step, leaseId: flow.leaseId, depth: 1 }, true);
  };
  const leave = (done: Note = none) => {
    setNote(done);
    if (flow && flow.depth > 0) navigate(-flow.depth);
  };
  // The page places itself after Back and Forward: the browser would put it where it was on that entry, often at the
  // bottom of a step, by Continue.
  useEffect(() => {
    const before = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => { history.scrollRestoration = before; };
  }, []);
  // Back on the list after the steps: the top of the page, with the cursor on "Add a lease".
  const wasOpen = useRef(false);
  useEffect(() => {
    if (flow) {
      wasOpen.current = true;
      return;
    }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => document.getElementById(addId)?.focus({ preventScroll: true }));
  }, [flow, addId]);

  if (loadError) return <StatusMessage kind="error">{loadError}</StatusMessage>;
  if (!data) return <StatusMessage kind="working">Loading your leases…</StatusMessage>;
  const questions = (
    <p className="text-muted">
      Questions? Text or call <AriaLink href="sms:+14704704669" className={phoneLinkClass}>(470) 470-4669</AriaLink>.
    </p>
  );
  const flowLease = flow?.leaseId ? data.leases.find((l) => l.id === flow.leaseId) ?? null : null;
  if (flow && (flow.step === 1 || flowLease)) {
    return (
      <div className="grid gap-7">
        <AddLeaseSteps flow={flow} lease={flowLease} properties={data.properties} reload={load}
          onNext={forward} onBack={back} onLeave={leave} />
        {questions}
      </div>
    );
  }
  const add = (className = "") => (
    <Button id={addId} variant="lamp" type="button" className={className} onPress={() => start(1, null)}>
      Add a lease
    </Button>
  );
  return (
    <div className="grid gap-7">
      <div className="grid gap-3">
        {data.leases.length ? <div>{add()}</div> : (
          <Card kind="empty" title="Add your first lease">
            <p>Start with the signed lease. Then attach its property and invite your tenants.</p>
            {add("justify-self-start")}
          </Card>
        )}
        <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
      </div>
      {data.leases.map((lease) => (
        <LeaseCard
          key={lease.id}
          lease={lease}
          properties={data.properties}
          reload={load}
          onSetup={(step) => start(step, lease.id)}
          onDeleted={async () => { setNote({ message: "The lease is deleted.", kind: "success" }); await load(); }}
        />
      ))}
      {data.properties.length ? <Properties properties={data.properties} reload={load} /> : null}
      {questions}
    </div>
  );
}

/** How the tenants owe the rent (Hansen, 2026-12-18): every tenant owes the whole rent, or each only their share. */
const RENT_OWED = {
  joint: "Every tenant owes the whole rent (joint tenancy)",
  shares: "Each tenant owes only their share",
} as const;

function RentOwedChoice({ joint, onChange }: { joint: boolean; onChange: (joint: boolean) => void }) {
  return (
    <RadioGroup label="How do the tenants owe the rent?" value={joint ? "joint" : "shares"} onChange={(v) => onChange(v === "joint")}>
      <Radio value="joint">{RENT_OWED.joint}</Radio>
      <Radio value="shares">{RENT_OWED.shares}</Radio>
    </RadioGroup>
  );
}

/* ---------- Adding a lease, in steps ---------- */

/** Adding a lease, one step at a time (Hansen, 2026-12-24): a screen per step, a progress bar, Back and Continue.
 *  Step 1 saves the lease, so leaving after it keeps a draft, which "Continue setup" on its card reopens. */
function AddLeaseSteps({ flow, lease, properties, reload, onNext, onBack, onLeave }: {
  flow: Flow; lease: Lease | null; properties: Property[]; reload: () => Promise<void>;
  onNext: (leaseId: number) => void; onBack: () => void; onLeave: (done?: Note) => void;
}) {
  const titleId = useId();
  const cardRef = useRef<HTMLElement>(null);
  const stepRef = useRef<HTMLHeadingElement>(null);
  // Each step starts at the top of the card, with the cursor on the step's name, so screen readers say which it is.
  useEffect(() => {
    cardRef.current?.scrollIntoView({ block: "start" });
    stepRef.current?.focus({ preventScroll: true });
  }, [flow.step]);
  return (
    <Card as="section" ref={cardRef} aria-labelledby={titleId} className="scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className={cardTitleClass}>Add a lease</h2>
        <Button variant="quiet" size="sm" type="button" onPress={() => onLeave()}>
          {lease ? "Finish later" : "Cancel"}
        </Button>
      </div>
      <StepProgress step={flow.step} headingRef={stepRef} />
      {flow.step === 1 ? <LeaseStep lease={lease} reload={reload} onSaved={onNext} /> : null}
      {flow.step === 2 && lease ? (
        <PropertyStep lease={lease} properties={properties} reload={reload} onBack={onBack} onDone={() => onNext(lease.id)} />
      ) : null}
      {flow.step === 3 && lease ? (
        <InviteForm lease={lease} reload={reload} pending={notInvited(lease)}
          onSent={(message) => onLeave({ message, kind: "success" })}
          steps={{ onBack, onSkip: () => onLeave() }} />
      ) : null}
    </Card>
  );
}

// The bar fills to the middle of the current step, so it is never full while a step is still to do.
const BAR_WIDTH = ["w-1/6", "w-1/2", "w-5/6"] as const;

/** "Step 2 of 3: Property", a bar filled to that step (the kit ProgressBar's colours), and the three steps by name.
 *  In a lease card (`compact`) it shows the words and the bar only. */
function StepProgress({ step, headingRef, compact = false }: {
  step: Step; headingRef?: RefObject<HTMLHeadingElement | null>; compact?: boolean;
}) {
  return (
    <div className="grid gap-2">
      <h3 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className={`${subClass} outline-none`}>
        Step {step} of 3: {STEP_NAMES[step - 1]}
      </h3>
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-line">
        <div className={`h-full rounded-full bg-lamp ${BAR_WIDTH[step - 1]}`} />
      </div>
      {compact ? null : (
        <ol className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
          {STEP_NAMES.map((name, i) => (
            <li key={name} aria-current={i + 1 === step ? "step" : undefined}
              className={`flex items-center gap-1.5 ${i + 1 === step ? "font-semibold text-ink" : "text-muted"}`}>
              {i + 1 < step ? <Icon name="check" size={16} /> : (
                <span aria-hidden="true" className={`size-2.5 rounded-full ${i + 1 === step ? "bg-lamp" : "border border-muted"}`} />
              )}
              {name}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** The foot of each step: Back on the left; on the right, the step's main button, with `extra` before it. */
function StepButtons({ onBack, busy, label = "Continue", extra }: {
  onBack?: () => void; busy: boolean; label?: string; extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      {onBack ? <Button variant="quiet" type="button" isDisabled={busy} onPress={onBack}>Back</Button> : <span />}
      <div className="flex flex-wrap gap-3">
        {extra}
        <Button variant="lamp" type="submit" className={busyClass} isDisabled={busy}>{label}</Button>
      </div>
    </div>
  );
}

/** Step 1: the signed lease, its dates and its total rent. Back from step 2 shows the saved lease, to change. */
function LeaseStep({ lease, reload, onSaved }: {
  lease: Lease | null; reload: () => Promise<void>; onSaved: (leaseId: number) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [start, setStart] = useState(lease?.start_date ?? "");
  const [end, setEnd] = useState(lease?.end_date ?? "");
  const [monthToMonth, setMonthToMonth] = useState(Boolean(lease && !lease.end_date));
  const [rent, setRent] = useState(lease ? (lease.total_rent_cents / 100).toFixed(2) : "");
  const [joint, setJoint] = useState(lease ? lease.joint : true);
  const jointChosen = useRef(Boolean(lease)); // the owner picked one: a reading doesn't change it
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [note, setNote] = useState<Note>(none);
  const [busy, setBusy] = useState(false);
  const [readNote, setReadNote] = useState<Note>(none);
  const [readFor, setReadFor] = useState<{ file: File; id: number } | null>(null);
  const chosen = useRef<File | null>(null);
  const typed = useRef({ start, end, rent, monthToMonth });
  typed.current = { start, end, rent, monthToMonth };

  const choose = (f: File | null) => {
    const bad = f ? pdfProblem(f) : "";
    setFile(f);
    chosen.current = f;
    setErrors((e) => ({ ...e, file: bad }));
    setReadNote(none);
    if (f && !bad) void readLease(f);
  };

  // Has Claude read the lease, then fills only the fields the owner hasn't typed in.
  const readLease = async (f: File) => {
    setReadNote({ message: "Reading the lease. This can take up to a minute.", kind: "working" });
    const res = await putPdf("/api/portal/leases/read", f);
    if (chosen.current !== f) return; // another file was chosen, or the lease was added, meanwhile
    if (res.status === 503 && res.data.error === "reading_off") return setReadNote(none);
    if (!res.ok) return setReadNote({ message: "We couldn't read this lease. Type its details below.", kind: "preview" });
    const found = res.data.found as Found;
    setReadFor({ file: f, id: Number(res.data.read_id) });
    const now = typed.current;
    const filled: string[] = [];
    if (found.start_date && !now.start) { setStart(found.start_date); filled.push("start_date"); }
    if (!now.end && !now.monthToMonth) {
      if (found.end_date) { setEnd(found.end_date); filled.push("end_date"); }
      else if (found.month_to_month) { setMonthToMonth(true); filled.push("end_date"); }
    }
    if (found.total_rent && !now.rent.trim()) { setRent(found.total_rent); filled.push("total_rent"); }
    if (found.joint !== null && !jointChosen.current) setJoint(found.joint);
    setErrors((e) => ({ ...e, ...Object.fromEntries(filled.map((k) => [k, ""])) }));
    track("portal_lease_read", { filled: filled.length, address: Boolean(found.address), tenants: found.tenants.length });
    const due = found.rent_due_day && found.rent_due_day !== 1
      ? ` The lease says rent is due on the ${ordinal(found.rent_due_day)}. The portal collects rent on the 1st.` : "";
    const later = found.address || found.tenants.length ? " In the next steps, we'll fill in its property and tenants too." : "";
    const noEnd = Boolean(found.start_date && !found.end_date && !found.month_to_month && !now.end && !now.monthToMonth);
    const ends = noEnd ? " The lease doesn't say when it ends. Enter the end date, or choose month to month." : "";
    const kind = noEnd ? "preview" : "success";
    if (filled.length) {
      return setReadNote({ message: `We filled in what we found in the lease. Check each detail before you continue.${ends}${later}${due}`, kind });
    }
    if (found.start_date || found.end_date || found.month_to_month || found.total_rent || later) {
      return setReadNote({ message: `We read the lease.${ends}${later}${due}`, kind });
    }
    setReadNote({ message: "We couldn't find the lease's details in this PDF. Type them below.", kind: "preview" });
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const local: Record<string, string> = {};
    if (!lease) {
      const bad = pdfProblem(file);
      if (bad) local.file = bad;
    }
    if (!start) local.start_date = "Enter the date the lease starts.";
    if (!monthToMonth && !end) local.end_date = "Enter the end date, or choose month to month.";
    if (!rent.trim()) local.total_rent = "Enter the total monthly rent, like 2450 or 2450.00.";
    setErrors(local);
    if (Object.keys(local).length) {
      // The click must never look like nothing happened: say so by the button, and move to the first field to fix.
      const first = (["file", "start_date", "end_date", "total_rent"] as const).find((k) => local[k]);
      const ids = { file: "l-file", start_date: "l-start", end_date: "l-end", total_rent: "l-rent" };
      if (first) document.getElementById(ids[first])?.focus();
      return setNote({ message: "Fix the details marked in red above.", kind: "error" });
    }
    setBusy(true);
    if (lease) {
      // Back from step 2: save what changed on the lease already added.
      setNote({ message: "Saving…", kind: "working" });
      const res = await send(`/api/portal/leases/${lease.id}`, "PATCH", {
        start_date: start, end_date: monthToMonth ? "" : end, total_rent: rent.trim(), joint,
      });
      setBusy(false);
      if (!res.ok) {
        const { message, fields } = fieldErrors(res.data);
        setErrors(fields);
        return setNote({ message, kind: "error" });
      }
      setNote(none);
      await reload();
      return onSaved(lease.id);
    }
    setNote({ message: "Uploading the lease…", kind: "working" });
    const res = await putPdf("/api/portal/leases", file as File, {
      "X-Lease-Start": start,
      "X-Lease-End": monthToMonth ? "" : end,
      "X-Lease-Rent": rent.trim(),
      "X-Lease-Read": readFor && readFor.file === file ? String(readFor.id) : "",
      "X-Lease-Joint": joint ? "1" : "0",
    });
    setBusy(false);
    if (!res.ok) {
      const { message, fields } = fieldErrors(res.data);
      setErrors(fields);
      return setNote({ message, kind: "error" });
    }
    track("portal_lease_added");
    chosen.current = null;
    setNote(none);
    await reload();
    onSaved(Number((res.data.lease as { id: number }).id));
  };

  return (
    <Form className={portalFormClass} validationBehavior="aria" onSubmit={onSubmit}>
      {lease ? <LeaseFiles lease={lease} reload={reload} top /> : (
        <>
          <PdfPicker id="l-file" label="Signed lease (PDF, up to 20 MB)" file={file} error={errors.file || ""} onChoose={choose} />
          <StatusMessage kind={readNote.kind} compact>{readNote.message}</StatusMessage>
        </>
      )}
      <FieldRow cols={2}>
        <InputField id="l-start" label="Start date" value={start} onChange={setStart} error={errors.start_date}
          isRequired inputProps={{ type: "date" }} />
        <InputField id="l-end" label="End date" value={monthToMonth ? "" : end} onChange={setEnd}
          error={errors.end_date} isDisabled={monthToMonth} inputProps={{ type: "date" }} />
      </FieldRow>
      <Checkbox isSelected={monthToMonth} onChange={(on) => { setMonthToMonth(on); setErrors((e) => ({ ...e, end_date: "" })); }}>
        Month to month (no end date)
      </Checkbox>
      <InputField id="l-rent" label="Total monthly rent" labelNote="(all tenants together)" value={rent} onChange={setRent}
        error={errors.total_rent} isRequired inputProps={{ inputMode: "decimal" }}
        hint="Rent is due on the 1st of each month." />
      <RentOwedChoice joint={joint} onChange={(j) => { jointChosen.current = true; setJoint(j); }} />
      <StepButtons busy={busy} />
      <StatusMessage kind={note.kind}>{note.message}</StatusMessage>
    </Form>
  );
}

/* ---------- One lease ---------- */

function LeaseCard({ lease, properties, reload, onDeleted, onSetup }: {
  lease: Lease; properties: Property[]; reload: () => Promise<void>; onDeleted: () => Promise<void>;
  onSetup: (step: Step) => void;
}) {
  const property = properties.find((p) => p.id === lease.property_id) || null;
  const statusLabel = { draft: "Draft", active: "Active", ended: "Ended" }[lease.status];
  const title = property ? placeLabel(property) : "New lease";
  const currency = property ? ` ${property.currency}` : "";
  // Ending and deleting live in the Manage menu at the top (Hansen, 2026-12-24). Each opens its form just under the
  // lease's dates; closing the form puts the cursor back on Manage.
  const canEnd = Boolean(property && !lease.end_date);
  const [panel, setPanel] = useState<"end" | "delete" | null>(null);
  const manageId = useId();
  const close = () => {
    setPanel(null);
    requestAnimationFrame(() => document.getElementById(manageId)?.focus());
  };
  // A lease left part-way through the steps (no property yet, or no tenants yet) picks them up where they stopped.
  const setupStep: Step | null = lease.status === "ended" ? null : !property ? 2 : !lease.tenants.length ? 3 : null;
  return (
    <Card as="section" aria-label={`Lease: ${title}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl leading-tight [overflow-wrap:anywhere]">{title}</h2>
        <div className="flex items-center gap-3">
          <span className={badgeClass}>{statusLabel}</span>
          <MenuTrigger placement="bottom end">
            <Button id={manageId} variant="quiet" size="sm" aria-label={`Manage lease: ${title}`}>
              Manage
              <Icon name="chevron-down" size={16} />
            </Button>
            <Menu onAction={(key) => setPanel(key === "end" ? "end" : "delete")}>
              {canEnd ? <MenuItem id="end">End the lease</MenuItem> : null}
              <MenuItem id="delete">Delete lease</MenuItem>
            </Menu>
          </MenuTrigger>
        </div>
      </div>
      <p className="text-muted">
        {leaseDates(lease.start_date, lease.end_date)}. Total rent {money(lease.total_rent_cents)}{currency} a month, due on the 1st.
      </p>
      {panel === "end" && canEnd ? <EndLease lease={lease} reload={reload} onClose={close} /> : null}
      {panel === "delete" ? <DeleteLease lease={lease} onDeleted={onDeleted} onKeep={close} /> : null}
      {setupStep ? (
        <div className={`${panelClass} grid gap-3`}>
          <StepProgress step={setupStep} compact />
          <Button variant="lamp" type="button" className="justify-self-start" onPress={() => onSetup(setupStep)}>
            Continue setup
          </Button>
        </div>
      ) : null}
      <LeaseFiles lease={lease} reload={reload} />
      <RentOwed lease={lease} reload={reload} />
      {property && lease.tenants.length ? <Tenants lease={lease} currency={property.currency} reload={reload} /> : null}
    </Card>
  );
}

/** How the tenants owe the rent, as one line with "Change", which opens the two choices (each saves at once). */
function RentOwed({ lease, reload }: { lease: Lease; reload: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<Note>(none);
  const box = useRef<HTMLDivElement>(null);
  const changeId = useId();
  useEffect(() => {
    if (open) box.current?.querySelector<HTMLInputElement>("input[type=radio]:checked")?.focus();
  }, [open]);
  const change = async (joint: boolean) => {
    setNote({ message: "Saving…", kind: "working" });
    const res = await send(`/api/portal/leases/${lease.id}`, "PATCH", { joint });
    if (!res.ok) return setNote({ message: String(res.data.error || "That didn't work. Please try again."), kind: "error" });
    setNote({ message: "Saved.", kind: "success" });
    await reload();
  };
  const done = () => {
    setOpen(false);
    setNote(none);
    requestAnimationFrame(() => document.getElementById(changeId)?.focus());
  };
  return (
    <div ref={box} className="grid gap-2 border-t border-line pt-4">
      {open ? (
        <>
          <RentOwedChoice joint={lease.joint} onChange={(j) => void change(j)} />
          <Button variant="quiet" size="sm" type="button" className="justify-self-start" onPress={done}>Done</Button>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid gap-1">
            <span className="text-sm font-semibold">How do the tenants owe the rent?</span>
            <span>{lease.joint ? RENT_OWED.joint : RENT_OWED.shares}</span>
          </div>
          <Button id={changeId} variant="quiet" size="sm" type="button" onPress={() => setOpen(true)}>Change</Button>
        </div>
      )}
      <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
    </div>
  );
}

/** The lease PDF and its earlier versions. `top`: first in its box, so no line above it. */
function LeaseFiles({ lease, reload, top = false }: { lease: Lease; reload: () => Promise<void>; top?: boolean }) {
  const [note, setNote] = useState<Note>(none);
  const [current, ...earlier] = lease.files;
  const replace = async (file: File | null) => {
    if (!file) return;
    const bad = pdfProblem(file);
    if (bad) return setNote({ message: bad, kind: "error" });
    setNote({ message: "Uploading the new version…", kind: "working" });
    const res = await putPdf(`/api/portal/leases/${lease.id}/file`, file);
    if (!res.ok) return setNote({ message: String(res.data.error || "The upload didn't finish."), kind: "error" });
    setNote({ message: `Saved as version ${res.data.version}. Earlier versions are kept.`, kind: "success" });
    await reload();
  };
  return (
    <div className={`grid gap-2 ${top ? "" : "border-t border-line pt-4"}`}>
      <h3 className={subClass}>Lease PDF</h3>
      {current ? (
        <p className="[overflow-wrap:anywhere]">
          <a href={`/api/portal/leases/${lease.id}/file`}>{current.file_name}</a>
          {lease.files.length > 1 ? <span className="text-muted"> (version {current.version})</span> : null}
        </p>
      ) : null}
      {earlier.length ? (
        <p className="text-sm text-muted">
          Earlier versions:{" "}
          {earlier.map((f, i) => (
            <span key={f.version}>
              {i ? ", " : ""}
              <a href={`/api/portal/leases/${lease.id}/file?v=${f.version}`}>version {f.version}</a>
            </span>
          ))}
        </p>
      ) : null}
      <FileTrigger acceptedFileTypes={[".pdf", "application/pdf"]} onSelect={(list) => void replace(list?.[0] ?? null)}>
        <KitButton variant="quiet" className="justify-self-start">Upload a new version</KitButton>
      </FileTrigger>
      <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
    </div>
  );
}

/* ---------- Attach the property ---------- */

/** The owner's property at the lease's address: one property, "several" in that building, or null for none. */
function matchProperty(a: FoundAddress, properties: Property[]): Property | "several" | null {
  const number = (street: string | null) => (street || "").trim().match(/^\d+[a-z]?\b/i)?.[0].toLowerCase() || "";
  const postal = (v: string | null, country: string | null) => (country === "US" ? squash(v).slice(0, 5) : squash(v));
  if (!a.postal_code || !number(a.street)) return null;
  const building = properties.filter((p) =>
    p.country === a.country && postal(p.postal_code, p.country) === postal(a.postal_code, a.country) &&
    number(p.street) === number(a.street));
  if (!building.length) return null;
  const unit = squash(a.unit_label);
  const sameUnit = building.filter((p) => {
    const theirs = squash(p.unit_label);
    return theirs === unit || Boolean(unit && theirs && (theirs.includes(unit) || unit.includes(theirs)));
  });
  if (sameUnit.length === 1) return sameUnit[0];
  return building.length === 1 && !unit ? building[0] : "several";
}

const NEW_PROPERTY = "new";

/** Step 2: which property the lease is for, one of the owner's or a new one. The property the lease names is chosen
 *  for the owner, or its address filled in, to check. Continue adds a new property, then attaches it. */
function PropertyStep({ lease, properties, reload, onBack, onDone }: {
  lease: Lease; properties: Property[]; reload: () => Promise<void>; onBack: () => void; onDone: () => void;
}) {
  const address = lease.property_id ? null : lease.found?.address || null;
  const [match] = useState(() => (address ? matchProperty(address, properties) : null));
  const [choice, setChoice] = useState<string | null>(() =>
    lease.property_id ? String(lease.property_id)
    : !properties.length || (address && !match) ? NEW_PROPERTY
    : match && match !== "several" ? String(match.id) : null);
  const [fields, setFields] = useState<PropertyDraft>(() => blankProperty(address));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [note, setNote] = useState<Note>(none);
  const [busy, setBusy] = useState(false);
  const adding = choice === NEW_PROPERTY;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!choice) return setNote({ message: "Choose a property.", kind: "error" });
    if (!adding && Number(choice) === lease.property_id) return onDone(); // unchanged, after Back from step 3
    setBusy(true);
    let propertyId = Number(choice);
    if (adding) {
      setNote({ message: "Adding the property…", kind: "working" });
      const res = await send("/api/portal/properties", "POST", fields);
      if (!res.ok) {
        setBusy(false);
        const { message, fields: wrong } = fieldErrors(res.data);
        setErrors(wrong);
        return setNote({ message, kind: "error" });
      }
      track("portal_property_added");
      setErrors({});
      propertyId = (res.data.property as Property).id;
    }
    setNote({ message: "Attaching the property…", kind: "working" });
    const res = await send(`/api/portal/leases/${lease.id}`, "PATCH", { property_id: propertyId });
    setBusy(false);
    if (!res.ok) {
      // A property just added stays added: choose it, so trying again attaches it instead of adding it twice.
      if (adding) {
        await reload();
        setChoice(String(propertyId));
      }
      return setNote({ message: String(res.data.error || "That didn't work. Please try again."), kind: "error" });
    }
    setNote(none);
    await reload();
    onDone();
  };

  return (
    <Form className={portalFormClass} validationBehavior="aria" onSubmit={onSubmit}>
      {match && match !== "several" && choice === String(match.id) ? (
        <StatusMessage kind="success" compact>The lease names this property, so we chose it.</StatusMessage>
      ) : null}
      {match === "several" && address?.street ? (
        <StatusMessage kind="preview" compact>{`The lease is for ${placeLabel({ unit_label: address.unit_label || "", street: address.street, city: address.city || "" })}.`}</StatusMessage>
      ) : null}
      {properties.length ? (
        <RadioGroup label="Which property is this lease for?" value={choice}
          onChange={(v) => { setChoice(v); setNote(none); }}>
          {properties.map((p) => <Radio key={p.id} value={String(p.id)}>{placeLabel(p)}</Radio>)}
          <Radio value={NEW_PROPERTY}>A new property</Radio>
        </RadioGroup>
      ) : (
        <p>Which property is this lease for?</p>
      )}
      {adding ? <PropertyFields f={fields} setF={setFields} errors={errors} fromLease={Boolean(address)} /> : null}
      <StepButtons onBack={onBack} busy={busy} />
      <StatusMessage kind={note.kind}>{note.message}</StatusMessage>
    </Form>
  );
}

type PropertyDraft = { unit_label: string; street: string; city: string; country: string; region: string; postal_code: string };
const blankProperty = (a: FoundAddress | null): PropertyDraft => ({
  unit_label: a?.unit_label || "", street: a?.street || "", city: a?.city || "",
  country: a?.country || "CA", region: a?.region || "", postal_code: a?.postal_code || "",
});

/** A new property's address. Its country sets the rent's currency. */
function PropertyFields({ f, setF, errors, fromLease }: {
  f: PropertyDraft; setF: Dispatch<SetStateAction<PropertyDraft>>; errors: Record<string, string>; fromLease: boolean;
}) {
  const n = useId();
  const set = (k: keyof PropertyDraft) => (v: string | null) => setF((old) => ({ ...old, [k]: v ?? "" }));
  const country = f.country === "US" ? "US" : "CA";
  return (
    <div className="grid gap-4">
      {fromLease ? (
        <StatusMessage kind="success" compact>We filled in the address from the lease. Check it before you continue.</StatusMessage>
      ) : null}
      <FieldRow cols={2}>
        <SelectField id={`p-country-${n}`} label="Country" value={f.country} options={COUNTRIES} error={errors.country}
          onChange={(v) => setF((old) => ({ ...old, country: v ?? "CA", region: "" }))} />
        <InputField id={`p-unit-${n}`} label="Unit" labelNote="(optional, like Main or Bsmt)" value={f.unit_label}
          onChange={set("unit_label")} maxLength={40} />
      </FieldRow>
      <InputField id={`p-street-${n}`} label="Street address" value={f.street} onChange={set("street")} error={errors.street}
        isRequired maxLength={120} autoComplete="off" />
      <FieldRow cols={3}>
        <InputField id={`p-city-${n}`} label="City" value={f.city} onChange={set("city")} error={errors.city} isRequired maxLength={80} />
        <SelectField id={`p-region-${n}`} label={country === "CA" ? "Province" : "State"} placeholder="Choose"
          value={f.region || null} onChange={set("region")} options={REGIONS[country]} error={errors.region} />
        <InputField id={`p-postal-${n}`} label={country === "CA" ? "Postal code" : "ZIP code"} value={f.postal_code}
          onChange={set("postal_code")} error={errors.postal_code} isRequired maxLength={10} />
      </FieldRow>
      <p className="text-sm text-muted">
        {country === "CA" ? "Rent is in Canadian dollars (CAD)." : "Rent is in U.S. dollars (USD)."}
      </p>
    </div>
  );
}

/* ---------- Tenants ---------- */

const expires = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";

function Tenants({ lease, currency, reload }: { lease: Lease; currency: string; reload: () => Promise<void> }) {
  const [note, setNote] = useState<Note>(none);
  // The invite form stays closed until "Invite tenants" (Hansen, 2026-12-24: less to scroll past).
  const [inviting, setInviting] = useState(false);
  const inviteId = useId();
  const act = async (t: Tenant, action: "resend" | "cancel") => {
    setNote({ message: action === "resend" ? "Sending a new invite…" : "Cancelling the invite…", kind: "working" });
    const res = await send(`/api/portal/tenants/${t.id}/${action}`, "POST");
    if (!res.ok) return setNote({ message: String(res.data.error || "That didn't work. Please try again."), kind: "error" });
    setNote({ message: action === "resend" ? `We sent ${t.first_name} a new invite.` : `${t.first_name}'s invite is cancelled.`, kind: "success" });
    await reload();
  };
  const closeInvite = () => {
    setInviting(false);
    requestAnimationFrame(() => document.getElementById(inviteId)?.focus());
  };
  const statusText = (t: Tenant) =>
    t.status === "active" ? "Joined" : t.status === "expired" ? "Invite expired" : `Invited, link works until ${expires(t.invite_expires_at)}`;

  return (
    <div className="grid gap-3 border-t border-line pt-4">
      <h3 className={subClass}>Tenants</h3>
      {lease.tenants.length ? (
        <ul className="grid gap-3">
          {lease.tenants.map((t) => (
            <li key={t.id} className="grid gap-1 rounded-lg border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="[overflow-wrap:anywhere]">{t.first_name} {t.last_name}</strong>
                <span className={badgeClass}>{statusText(t)}</span>
              </div>
              <span className="text-muted [overflow-wrap:anywhere]">{t.email}</span>
              {!lease.joint ? <span>Share: {money(t.rent_cents)} {currency} a month</span> : null}
              {t.status !== "active" ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button variant="quiet" size="sm" type="button" onPress={() => void act(t, "resend")}>Send a new invite</Button>
                  <Button variant="quiet" size="sm" type="button" onPress={() => void act(t, "cancel")}>Cancel invite</Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">No tenants yet. Invite each tenant on the lease below.</p>
      )}
      {lease.tenants.length && !lease.joint ? (
        <StatusMessage kind={lease.shares_match ? "success" : "preview"} compact>
          {lease.shares_match
            ? `The shares add up to the total rent, ${money(lease.total_rent_cents)}.`
            : `The shares add up to ${money(lease.shares_cents)}. The total rent is ${money(lease.total_rent_cents)}.`}
        </StatusMessage>
      ) : null}
      <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
      {inviting ? (
        <InviteForm lease={lease} reload={reload} pending={notInvited(lease)} autoFocus onCancel={closeInvite}
          onSent={(message) => { setNote({ message, kind: "success" }); closeInvite(); }} />
      ) : (
        <Button id={inviteId} variant="quiet" type="button" className="justify-self-start"
          onPress={() => { setNote(none); setInviting(true); }}>
          Invite tenants
        </Button>
      )}
    </div>
  );
}

/** The tenants named in the lease PDF who haven't been invited yet, matched by email or by name. */
const notInvited = (lease: Lease) =>
  (lease.found?.tenants || []).filter((n) => !lease.tenants.some((t) =>
    (n.email && t.email.toLowerCase() === n.email) ||
    (squash(t.first_name) === squash(n.first_name) && squash(t.last_name) === squash(n.last_name))));

const MAX_INVITE_ROWS = 8; // the server takes up to 8 in one send
type InviteRow = { key: number; first_name: string; last_name: string; email: string; rent: string };
type RowProblem = { index: number; fields: string[]; error?: string };

/** "2450", "2,450.00" or "$2450.5" as cents, for the running total; 0 when it isn't an amount yet. */
const toCents = (v: string) => {
  const s = v.replace(/[$,\s]/g, "");
  return /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : 0;
};

/** Invites one or more tenants in one send (Hansen, 2026-12-18). On a joint lease no share is asked. In a lease card
 *  it sits in a tinted box with Cancel (`onCancel`); as step 3 (`steps`) it has Back and "Skip for now". */
function InviteForm({ lease, reload, pending, onSent, onCancel, steps, autoFocus = false }: {
  lease: Lease; reload: () => Promise<void>; pending: FoundTenant[]; onSent: (message: string) => void;
  onCancel?: () => void; steps?: { onBack: () => void; onSkip: () => void }; autoFocus?: boolean;
}) {
  const counter = useRef(0);
  const blankRow = (t?: FoundTenant): InviteRow =>
    ({ key: counter.current++, first_name: t?.first_name ?? "", last_name: t?.last_name ?? "", email: t?.email ?? "", rent: "" });
  const fresh = () => (pending.length ? pending.slice(0, MAX_INVITE_ROWS).map(blankRow) : [blankRow()]);
  const [rows, setRows] = useState<InviteRow[]>(fresh);
  const [errors, setErrors] = useState<Record<number, Record<string, string>>>({});
  const [note, setNote] = useState<Note>(none);
  const [busy, setBusy] = useState(false);
  const n = useId();

  const set = (key: number, field: Exclude<keyof InviteRow, "key">) => (v: string) =>
    setRows((old) => old.map((r) => (r.key === key ? { ...r, [field]: v } : r)));
  const remove = (key: number) => {
    setRows((old) => old.filter((r) => r.key !== key));
    setErrors(({ [key]: _gone, ...rest }) => rest);
  };
  const add = () => setRows((old) => (old.length < MAX_INVITE_ROWS ? [...old, blankRow()] : old));

  // Shares only: what the shares come to with these invites, against the lease's total rent.
  const typed = rows.reduce((sum, r) => sum + toCents(r.rent), 0);
  const withThese = lease.shares_cents + typed;
  const left = lease.total_rent_cents - lease.shares_cents;
  const split = () => {
    const each = Math.floor(left / rows.length);
    const extra = left - each * rows.length;
    setRows((old) => old.map((r, i) => ({ ...r, rent: ((each + (i < extra ? 1 : 0)) / 100).toFixed(2) })));
  };
  const fieldId = (key: number, field: string) => `i-${field}-${key}-${n}`;
  const sendLabel = rows.length > 1 ? `Send ${rows.length} invites` : "Send invite";

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setNote({ message: rows.length > 1 ? "Sending the invites…" : "Sending the invite…", kind: "working" });
    const res = await send(`/api/portal/leases/${lease.id}/tenants`, "POST", {
      tenants: rows.map(({ key, rent, ...r }) => (lease.joint ? r : { ...r, rent })),
    });
    setBusy(false);
    if (!res.ok) {
      const problems = ((res.data.rows as RowProblem[] | undefined) ?? []).filter((p) => rows[p.index]);
      const byRow: Record<number, Record<string, string>> = {};
      for (const p of problems) {
        byRow[rows[p.index].key] = Object.fromEntries(
          p.fields.map((f) => [f, f === "email" && p.error ? p.error : FIELD_MESSAGES[f] ?? "Check this field."]),
        );
      }
      setErrors(byRow);
      if (problems[0]) document.getElementById(fieldId(rows[problems[0].index].key, problems[0].fields[0]))?.focus();
      return setNote({ message: String(res.data.error || "That didn't work. Please try again."), kind: "error" });
    }
    track("portal_tenant_invited", { count: rows.length });
    const names = andList(rows.map((r) => r.first_name.trim()));
    setErrors({});
    setNote(none);
    await reload();
    onSent(`We emailed ${names} ${rows.length > 1 ? "invites" : "an invite"} from accounts@prospecthorizon.properties.${res.data.warning ? ` ${res.data.warning}` : ""}`);
  };

  const fromLease = pending.filter((t) => rows.some((r) => r.first_name === t.first_name && r.last_name === t.last_name));
  return (
    <Form className={steps ? portalFormClass : `${portalFormClass} ${panelClass}`} validationBehavior="aria" onSubmit={onSubmit}>
      {steps ? null : <h4 className="font-semibold">Invite tenants</h4>}
      {fromLease.length ? (
        <p className="text-sm text-muted">
          {`From the lease: ${andList(fromLease.map((t) => `${t.first_name} ${t.last_name}`))}. Add ${fromLease.length > 1 ? "each one's" : "their"} email${lease.joint ? "" : " and monthly share"}.`}
        </p>
      ) : null}
      {rows.map((r, i) => {
        const e = errors[r.key] ?? {};
        const email = (
          <InputField id={fieldId(r.key, "email")} label="Email" type="email" value={r.email} onChange={set(r.key, "email")}
            error={e.email} isRequired maxLength={200} autoComplete="off"
            inputProps={{ autoCapitalize: "off", spellCheck: "false" }} />
        );
        return (
          <div key={r.key} role="group" aria-label={`Tenant ${i + 1}`}
            className={`grid gap-3 ${i ? "border-t border-line pt-4" : ""}`}>
            {rows.length > 1 ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Tenant {i + 1}</span>
                <Button variant="quiet" size="sm" type="button" onPress={() => remove(r.key)}>Remove</Button>
              </div>
            ) : null}
            <FieldRow cols={2}>
              <InputField id={fieldId(r.key, "first_name")} label="First name" value={r.first_name} onChange={set(r.key, "first_name")}
                error={e.first_name} isRequired maxLength={60} autoComplete="off" autoFocus={autoFocus && i === 0} />
              <InputField id={fieldId(r.key, "last_name")} label="Last name" value={r.last_name} onChange={set(r.key, "last_name")}
                error={e.last_name} isRequired maxLength={60} autoComplete="off" />
            </FieldRow>
            {lease.joint ? email : (
              <FieldRow cols={2}>
                {email}
                <InputField id={fieldId(r.key, "rent")} label="Monthly share" value={r.rent} onChange={set(r.key, "rent")}
                  error={e.rent} isRequired inputProps={{ inputMode: "decimal" }} />
              </FieldRow>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2">
        {rows.length < MAX_INVITE_ROWS ? (
          <Button variant="quiet" size="sm" type="button" onPress={add}>Add another tenant</Button>
        ) : null}
        {!lease.joint && left > 0 ? (
          <Button variant="quiet" size="sm" type="button" onPress={split}>
            {lease.shares_cents > 0 ? "Split the rest of the rent evenly" : "Split the rent evenly"}
          </Button>
        ) : null}
      </div>
      {!lease.joint && typed > 0 ? (
        <StatusMessage kind={withThese === lease.total_rent_cents ? "success" : "preview"} compact>
          {withThese === lease.total_rent_cents
            ? `With these invites, the shares add up to the total rent, ${money(lease.total_rent_cents)}.`
            : `With these invites, the shares add up to ${money(withThese)}. The total rent is ${money(lease.total_rent_cents)}.`}
        </StatusMessage>
      ) : null}
      {steps ? (
        <StepButtons onBack={steps.onBack} busy={busy} label={sendLabel}
          extra={<Button variant="quiet" type="button" isDisabled={busy} onPress={steps.onSkip}>Skip for now</Button>} />
      ) : (
        <div className="flex flex-wrap gap-3">
          <Button variant="lamp" type="submit" className={busyClass} isDisabled={busy}>{sendLabel}</Button>
          {onCancel ? <Button variant="quiet" type="button" isDisabled={busy} onPress={onCancel}>Cancel</Button> : null}
        </div>
      )}
      <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
    </Form>
  );
}

/* ---------- Ending a month-to-month lease ---------- */

/** Opened from the Manage menu only (Hansen, 2026-12-24). Shown open on every month-to-month lease, it read as asking
 *  for an end date again; it's for the day the owner or the tenants give notice. */
function EndLease({ lease, reload, onClose }: { lease: Lease; reload: () => Promise<void>; onClose: () => void }) {
  const [end, setEnd] = useState("");
  const [note, setNote] = useState<Note>(none);
  const n = useId();
  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!end) return setNote({ message: "Choose the last day of the lease.", kind: "error" });
    const res = await send(`/api/portal/leases/${lease.id}`, "PATCH", { end_date: end });
    if (!res.ok) return setNote({ message: fieldErrors(res.data).message, kind: "error" });
    setNote(none);
    onClose();
    await reload();
  };
  return (
    <Form className={`${panelClass} grid gap-3`} validationBehavior="aria" onSubmit={onSubmit}>
      <h3 className={subClass}>End this month-to-month lease</h3>
      <p>Use this when you or your tenants give notice.</p>
      <InputField id={`e-end-${n}`} label="Last day of the lease" value={end} onChange={setEnd} autoFocus
        inputProps={{ type: "date" }} />
      <div className="flex flex-wrap gap-3">
        <Button variant="quiet" type="submit">Set the end date</Button>
        <Button variant="quiet" type="button" onPress={onClose}>Cancel</Button>
      </div>
      <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
    </Form>
  );
}

/* ---------- Deleting a lease ---------- */

/** Opened from the Manage menu (Hansen, 2026-12-24). Deleting asks once more here on the page, never in a browser
 *  pop-up, and says what goes with the lease. */
function DeleteLease({ lease, onDeleted, onKeep }: { lease: Lease; onDeleted: () => Promise<void>; onKeep: () => void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(none);
  const joined = lease.tenants.filter((t) => t.status === "active").length;
  const pending = lease.tenants.length - joined;
  const remove = async () => {
    setBusy(true);
    setNote({ message: "Deleting…", kind: "working" });
    const res = await send(`/api/portal/leases/${lease.id}`, "DELETE");
    setBusy(false);
    if (!res.ok) return setNote({ message: String(res.data.error || "That didn't work. Please try again."), kind: "error" });
    track("portal_lease_deleted");
    await onDeleted();
  };
  return (
    <div className={`${panelClass} grid gap-3`} role="group" aria-label="Delete this lease">
      <h3 className={subClass}>Delete this lease?</h3>
      <p>
        The lease and {lease.files.length > 1 ? "every version of its PDF" : "its PDF"} are deleted for good. This
        can't be undone.
        {joined === 1 ? " The tenant who joined loses access to this lease but keeps their account." : ""}
        {joined > 1 ? ` The ${joined} tenants who joined lose access to this lease but keep their accounts.` : ""}
        {pending ? ` ${pending === 1 ? "The invite that hasn't been accepted stops" : `The ${pending} invites that haven't been accepted stop`} working.` : ""}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button variant="quiet" type="button" autoFocus isDisabled={busy} onPress={onKeep}>
          Keep the lease
        </Button>
        <Button variant="quiet" type="button" className={busyClass} isDisabled={busy} onPress={() => void remove()}>
          Yes, delete the lease
        </Button>
      </div>
      <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
    </div>
  );
}

/* ---------- Properties ---------- */

function Properties({ properties, reload }: { properties: Property[]; reload: () => Promise<void> }) {
  const [note, setNote] = useState<Note>(none);
  const remove = async (p: Property) => {
    const res = await send(`/api/portal/properties/${p.id}`, "DELETE");
    if (!res.ok) return setNote({ message: String(res.data.error || "That didn't work. Please try again."), kind: "error" });
    setNote({ message: `${placeLabel(p)} is removed.`, kind: "success" });
    await reload();
  };
  return (
    <Card kind="panel" title="Your properties">
      <ul className="grid gap-2">
        {properties.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
            <span className="[overflow-wrap:anywhere]">
              {placeLabel(p)}, {p.region} {p.postal_code} <span className="text-muted">({p.currency})</span>
            </span>
            {!p.has_lease ? (
              <Button variant="quiet" size="sm" type="button" onPress={() => void remove(p)}>Remove</Button>
            ) : null}
          </li>
        ))}
      </ul>
      <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
    </Card>
  );
}
