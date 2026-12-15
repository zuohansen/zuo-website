// The open jobs, as GET /api/jobs gives them (worker/index.js: jobs and arrivalDays). The Worker works out every
// window in the job's time zone, so the page does no time-zone maths.

export type ArrivalWindow = { start: string; end: string; label: string; best: boolean };
export type ArrivalDay = { date: string; label: string; windows: ArrivalWindow[] };
export type Job = {
  slug: string;
  title: string;
  trade: string;
  city: string;
  state: string;
  zip: string;
  zone: string;
  invited: boolean;
  /** Only with a valid invite key. */
  street?: string;
  /** Only with a valid invite key. */
  access_notes?: string;
  days: ArrivalDay[];
};

/** The invite from the job link, saved by the head script before analytics loads (see routes/vendors.tsx). */
export type Invite = { job: string; k: string };

export function readInvite(): Invite {
  return (window as unknown as { __invite?: Invite }).__invite || { job: "", k: "" };
}

export const place = (job: Job) => `${job.city}, ${job.state} ${job.zip}`;
export const jobLabel = (job: Job) => `${job.invited ? job.street + ", " : ""}${place(job)}: ${job.trade}`;

/** The open jobs, or [] if they didn't load. */
export async function fetchJobs(invite: Invite): Promise<Job[]> {
  try {
    // The invite key travels in a header, never in an address, so nothing that records addresses sees it.
    const q = invite.job ? "?" + new URLSearchParams({ job: invite.job }) : "";
    const headers: Record<string, string> = { Accept: "application/json" };
    if (invite.k) headers["X-Invite-Key"] = invite.k;
    const res = await fetch("/api/jobs" + q, { headers });
    const out = (await res.json()) as { ok?: boolean; jobs?: Job[] };
    if (!res.ok || !out.ok) throw new Error("Jobs didn't load");
    return out.jobs || [];
  } catch {
    return [];
  }
}
