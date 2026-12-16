// The signed-in owner's home on /owners (milestone 2, board card #9). The lease comes first (Hansen, 2026-12-14): the
// owner adds the signed lease as a PDF with its dates and total rent, attaches its property (one of theirs, or a new
// one), then invites the tenants, each with their own monthly share. The server (worker/leases.js) checks
// everything again; nothing here is trusted.

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { FileTrigger, Form, Link as AriaLink, isFileDropItem, type DropItem } from "react-aria-components";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { FieldRow, InputField, SelectField } from "../components/fields";
import { Button as KitButton } from "../components/kit/Button";
import { Checkbox } from "../components/kit/Checkbox";
import { DropZone } from "../components/kit/DropZone";
import { StatusMessage, type StatusKind } from "../components/StatusMessage";
import { track } from "../lib/analytics";
import { COUNTRIES, REGIONS, fieldErrors, leaseDates, money, placeLabel, send } from "./format";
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
type Lease = {
  id: number; property_id: number | null; start_date: string; end_date: string | null; total_rent_cents: number;
  status: "draft" | "active" | "ended"; files: LeaseFile[]; tenants: Tenant[]; shares_cents: number; shares_match: boolean;
};
type Overview = { properties: Property[]; leases: Lease[] };
type Note = { message: string; kind: StatusKind };
const none: Note = { message: "", kind: "working" };

const MAX_PDF = 20 * 1024 * 1024;
const subClass = "text-lg font-semibold";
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
  const load = useCallback(async () => {
    const res = await send("/api/portal/owner", "GET");
    if (res.status === 401) return location.replace("/owners");
    if (!res.ok) return setLoadError("We couldn't load your leases. Refresh the page to try again.");
    setLoadError("");
    setData(res.data as unknown as Overview);
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (loadError) return <StatusMessage kind="error">{loadError}</StatusMessage>;
  if (!data) return <StatusMessage kind="working">Loading your leases…</StatusMessage>;
  return (
    <div className="grid gap-7">
      <AddLease onAdded={load} first={!data.leases.length} />
      {data.leases.map((lease) => (
        <LeaseCard key={lease.id} lease={lease} properties={data.properties} reload={load} />
      ))}
      {data.properties.length ? <Properties properties={data.properties} reload={load} /> : null}
      <p className="text-muted">
        Questions? Text or call <AriaLink href="sms:+14704704669" className={phoneLinkClass}>(470) 470-4669</AriaLink>.
      </p>
    </div>
  );
}

/* ---------- Add a lease ---------- */

function AddLease({ onAdded, first }: { onAdded: () => Promise<void>; first: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [monthToMonth, setMonthToMonth] = useState(false);
  const [rent, setRent] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [note, setNote] = useState<Note>(none);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const local: Record<string, string> = {};
    const bad = pdfProblem(file);
    if (bad) local.file = bad;
    if (!start) local.start_date = "Enter the date the lease starts.";
    if (!monthToMonth && !end) local.end_date = "Enter the end date, or choose month to month.";
    if (!rent.trim()) local.total_rent = "Enter the total monthly rent, like 2450 or 2450.00.";
    setErrors(local);
    if (Object.keys(local).length) return setNote(none);
    setBusy(true);
    setNote({ message: "Uploading the lease…", kind: "working" });
    const res = await putPdf("/api/portal/leases", file as File, {
      "X-Lease-Start": start,
      "X-Lease-End": monthToMonth ? "" : end,
      "X-Lease-Rent": rent.trim(),
    });
    setBusy(false);
    if (!res.ok) {
      const { message, fields } = fieldErrors(res.data);
      setErrors(fields);
      return setNote({ message, kind: "error" });
    }
    track("portal_lease_added");
    setFile(null); setStart(""); setEnd(""); setRent(""); setMonthToMonth(false);
    setNote({ message: "Lease added. Next, attach its property below.", kind: "success" });
    await onAdded();
  };

  return (
    <Card title={first ? "Add your first lease" : "Add a lease"}>
      <p>Start with the signed lease. Then attach its property and invite your tenants.</p>
      <Form className={portalFormClass} validationBehavior="aria" onSubmit={onSubmit}>
        <PdfPicker id="l-file" label="Signed lease (PDF, up to 20 MB)" file={file} error={errors.file || ""}
          onChoose={(f) => { setFile(f); setErrors((e) => ({ ...e, file: f ? pdfProblem(f) : "" })); }} />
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
        <Button variant="lamp" type="submit" className={`justify-self-start ${busyClass}`} isDisabled={busy}>
          Add lease
        </Button>
      </Form>
      <StatusMessage kind={note.kind}>{note.message}</StatusMessage>
    </Card>
  );
}

/* ---------- One lease ---------- */

function LeaseCard({ lease, properties, reload }: { lease: Lease; properties: Property[]; reload: () => Promise<void> }) {
  const property = properties.find((p) => p.id === lease.property_id) || null;
  const statusLabel = { draft: "Draft", active: "Active", ended: "Ended" }[lease.status];
  const title = property ? placeLabel(property) : "New lease";
  const currency = property ? ` ${property.currency}` : "";
  return (
    <Card as="section" aria-label={`Lease: ${title}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl leading-tight [overflow-wrap:anywhere]">{title}</h2>
        <span className={badgeClass}>{statusLabel}</span>
      </div>
      <p className="text-muted">
        {leaseDates(lease.start_date, lease.end_date)}. Total rent {money(lease.total_rent_cents)}{currency} a month, due on the 1st.
      </p>
      <LeaseFiles lease={lease} reload={reload} />
      {!property ? <AttachProperty lease={lease} properties={properties} reload={reload} /> : null}
      {property ? <Tenants lease={lease} currency={property.currency} reload={reload} /> : null}
      {property && !lease.end_date ? <EndLease lease={lease} reload={reload} /> : null}
    </Card>
  );
}

function LeaseFiles({ lease, reload }: { lease: Lease; reload: () => Promise<void> }) {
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
    <div className="grid gap-2 border-t border-line pt-4">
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

function AttachProperty({ lease, properties, reload }: { lease: Lease; properties: Property[]; reload: () => Promise<void> }) {
  const [choice, setChoice] = useState<string | null>(null);
  const [adding, setAdding] = useState(!properties.length);
  const [note, setNote] = useState<Note>(none);
  const [busy, setBusy] = useState(false);
  const n = useId();

  const attach = async (propertyId: number) => {
    setBusy(true);
    setNote({ message: "Attaching the property…", kind: "working" });
    const res = await send(`/api/portal/leases/${lease.id}`, "PATCH", { property_id: propertyId });
    setBusy(false);
    if (!res.ok) return setNote({ message: String(res.data.error || "That didn't work. Please try again."), kind: "error" });
    setNote(none);
    await reload();
  };

  return (
    <div className="grid gap-3 border-t border-line pt-4">
      <h3 className={subClass}>Attach the property</h3>
      <p>Which property is this lease for?</p>
      {properties.length && !adding ? (
        <Form className="grid gap-3" validationBehavior="aria"
          onSubmit={(e) => { e.preventDefault(); if (choice) void attach(Number(choice)); else setNote({ message: "Choose a property.", kind: "error" }); }}>
          <SelectField id={`a-prop-${n}`} label="Your property" placeholder="Choose" value={choice} onChange={setChoice}
            options={properties.map((p) => ({ id: String(p.id), label: placeLabel(p) }))} />
          <div className="flex flex-wrap gap-3">
            <Button variant="lamp" type="submit" className={busyClass} isDisabled={busy}>Attach</Button>
            <Button variant="quiet" type="button" onPress={() => setAdding(true)}>Add a new property</Button>
          </div>
        </Form>
      ) : (
        <PropertyForm submitLabel="Add and attach" busyText="Adding the property…"
          onSaved={async (p) => { track("portal_property_added"); await attach(p.id); }}
          onCancel={properties.length ? () => setAdding(false) : undefined} />
      )}
      <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
    </div>
  );
}

function PropertyForm({ onSaved, onCancel, submitLabel, busyText }: {
  onSaved: (p: Property) => Promise<void>; onCancel?: () => void; submitLabel: string; busyText: string;
}) {
  const [f, setF] = useState({ unit_label: "", street: "", city: "", country: "CA", region: "", postal_code: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [note, setNote] = useState<Note>(none);
  const [busy, setBusy] = useState(false);
  const n = useId();
  const set = (k: keyof typeof f) => (v: string | null) => setF((old) => ({ ...old, [k]: v ?? "" }));
  const country = f.country === "US" ? "US" : "CA";

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setNote({ message: busyText, kind: "working" });
    const res = await send("/api/portal/properties", "POST", f);
    setBusy(false);
    if (!res.ok) {
      const { message, fields } = fieldErrors(res.data);
      setErrors(fields);
      return setNote({ message, kind: "error" });
    }
    setErrors({});
    setNote(none);
    await onSaved(res.data.property as Property);
  };

  return (
    <Form className={portalFormClass} validationBehavior="aria" onSubmit={onSubmit}>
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
      <div className="flex flex-wrap gap-3">
        <Button variant="lamp" type="submit" className={busyClass} isDisabled={busy}>{submitLabel}</Button>
        {onCancel ? <Button variant="quiet" type="button" onPress={onCancel}>Back to your properties</Button> : null}
      </div>
      <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
    </Form>
  );
}

/* ---------- Tenants ---------- */

const expires = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";

function Tenants({ lease, currency, reload }: { lease: Lease; currency: string; reload: () => Promise<void> }) {
  const [note, setNote] = useState<Note>(none);
  const act = async (t: Tenant, action: "resend" | "cancel") => {
    setNote({ message: action === "resend" ? "Sending a new invite…" : "Cancelling the invite…", kind: "working" });
    const res = await send(`/api/portal/tenants/${t.id}/${action}`, "POST");
    if (!res.ok) return setNote({ message: String(res.data.error || "That didn't work. Please try again."), kind: "error" });
    setNote({ message: action === "resend" ? `We sent ${t.first_name} a new invite.` : `${t.first_name}'s invite is cancelled.`, kind: "success" });
    await reload();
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
              <span>Share: {money(t.rent_cents)} {currency} a month</span>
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
      {lease.tenants.length ? (
        <StatusMessage kind={lease.shares_match ? "success" : "preview"} compact>
          {lease.shares_match
            ? `The shares add up to the total rent, ${money(lease.total_rent_cents)}.`
            : `The shares add up to ${money(lease.shares_cents)}. The total rent is ${money(lease.total_rent_cents)}.`}
        </StatusMessage>
      ) : null}
      <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
      <InviteForm lease={lease} reload={reload} />
    </div>
  );
}

function InviteForm({ lease, reload }: { lease: Lease; reload: () => Promise<void> }) {
  const empty = { first_name: "", last_name: "", email: "", rent: "" };
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [note, setNote] = useState<Note>(none);
  const [busy, setBusy] = useState(false);
  const firstRef = useRef<HTMLInputElement>(null);
  const n = useId();
  const set = (k: keyof typeof f) => (v: string) => setF((old) => ({ ...old, [k]: v }));

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setNote({ message: "Sending the invite…", kind: "working" });
    const res = await send(`/api/portal/leases/${lease.id}/tenants`, "POST", f);
    setBusy(false);
    if (!res.ok) {
      const { message, fields } = fieldErrors(res.data);
      setErrors(fields);
      return setNote({ message, kind: "error" });
    }
    track("portal_tenant_invited");
    setErrors({});
    setNote({
      message: `We emailed ${f.first_name} an invite from accounts@prospecthorizon.properties.${res.data.warning ? ` ${res.data.warning}` : ""}`,
      kind: "success",
    });
    setF(empty);
    await reload();
    firstRef.current?.focus();
  };

  return (
    <Form className={`${portalFormClass} rounded-lg bg-tint p-4`} validationBehavior="aria" onSubmit={onSubmit}>
      <h4 className="font-semibold">Invite a tenant</h4>
      <FieldRow cols={2}>
        <InputField id={`i-first-${n}`} label="First name" value={f.first_name} onChange={set("first_name")}
          error={errors.first_name} isRequired maxLength={60} inputRef={firstRef} autoComplete="off" />
        <InputField id={`i-last-${n}`} label="Last name" value={f.last_name} onChange={set("last_name")}
          error={errors.last_name} isRequired maxLength={60} autoComplete="off" />
      </FieldRow>
      <FieldRow cols={2}>
        <InputField id={`i-email-${n}`} label="Email" type="email" value={f.email} onChange={set("email")}
          error={errors.email} isRequired maxLength={200} autoComplete="off"
          inputProps={{ autoCapitalize: "off", spellCheck: "false" }} />
        <InputField id={`i-rent-${n}`} label="Monthly share" value={f.rent} onChange={set("rent")} error={errors.rent}
          isRequired inputProps={{ inputMode: "decimal" }} />
      </FieldRow>
      <Button variant="lamp" type="submit" className={`justify-self-start ${busyClass}`} isDisabled={busy}>
        Send invite
      </Button>
      <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
    </Form>
  );
}

/* ---------- Ending a month-to-month lease ---------- */

function EndLease({ lease, reload }: { lease: Lease; reload: () => Promise<void> }) {
  const [end, setEnd] = useState("");
  const [note, setNote] = useState<Note>(none);
  const n = useId();
  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!end) return setNote({ message: "Choose the last day of the lease.", kind: "error" });
    const res = await send(`/api/portal/leases/${lease.id}`, "PATCH", { end_date: end });
    if (!res.ok) return setNote({ message: fieldErrors(res.data).message, kind: "error" });
    setNote(none);
    await reload();
  };
  return (
    <Form className="grid gap-3 border-t border-line pt-4" validationBehavior="aria" onSubmit={onSubmit}>
      <h3 className={subClass}>End this month-to-month lease</h3>
      <InputField id={`e-end-${n}`} label="Last day of the lease" value={end} onChange={setEnd} inputProps={{ type: "date" }} />
      <Button variant="quiet" type="submit" className="justify-self-start">Set the end date</Button>
      <StatusMessage kind={note.kind} compact>{note.message}</StatusMessage>
    </Form>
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
