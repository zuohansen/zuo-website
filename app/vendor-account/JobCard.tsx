// One job on the vendor page: the old `card(job)`. Title, trade and place, where things stand, the confirmed visit
// (with the street, only once confirmed), the vendor's latest times, their files, and the upload form.

import { Button, Disclosure, DisclosurePanel } from "react-aria-components";
import { FormStatus, formCardClass } from "../components/fields";
import { UploadForm } from "./UploadForm";

/** One job, as GET /api/vendor/me sends it. */
export type VendorJob = {
  slug: string;
  title: string;
  trade: string;
  place: string;
  zone: string;
  open: boolean;
  sent_at: string;
  times: string[];
  visit: string;
  address: string;
  access: string;
  files: { name: string; size: number; uploaded_at: string }[];
};

/** "240 KB" or "3.4 MB". */
export const mb = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`);
const when = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// Groups "Sat, Dec 12, 11 AM–1 PM" labels into one line per day.
function byDay(times: string[]) {
  const days = new Map<string, string[]>();
  for (const t of times) {
    const cut = t.indexOf(",", t.indexOf(",") + 1);
    const day = t.slice(0, cut);
    if (!days.has(day)) days.set(day, []);
    days.get(day)!.push(t.slice(cut + 2));
  }
  return [...days].map(([day, hours]) => `${day}: ${hours.join(", ")}`);
}

/** The old `.a-meta`: muted, a little smaller. */
export const metaClass = "a-meta text-[0.95rem] text-muted";
/** The old `.a-sub`: a small sans-serif heading inside a job card. */
export const subClass = "a-sub m-0 font-sans text-[1.05rem] font-[650] tracking-normal";
const tintBox = "bg-tint";

export function JobCard({
  job,
  n,
  thanks,
  reload,
  uploaded,
}: {
  job: VendorJob;
  /** This card's number on the page, for the upload form's ids. */
  n: number;
  /** "Thanks. We got your file." after an upload, on the first card only. */
  thanks?: string;
  reload: () => Promise<void>;
  uploaded: (count: number) => Promise<void>;
}) {
  return (
    <article className={`lead-form a-job ${formCardClass.replace("gap-[16px]", "gap-[14px]")}`}>
      {thanks ? <FormStatus>{thanks}</FormStatus> : null}
      <h2 className="text-t2 leading-[1.15]">{job.title}</h2>
      <p className={metaClass}>{`${job.trade} · ${job.place}`}</p>
      <p>
        {job.visit
          ? "Your visit is confirmed. After the visit, upload your written estimate below."
          : job.open
            ? "We'll check your times against the tenants' schedule and email you to confirm one visit. After the visit, you'll upload your estimate here."
            : "This job is closed to new times."}
      </p>
      {job.visit ? (
        <dl className={`a-visit m-0 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-[14px] gap-y-[6px] rounded-[10px] px-[14px] py-[12px] ${tintBox} [&_dd]:m-0 [&_dd]:wrap-anywhere [&_dt]:font-[650]`}>
          <dt>Your visit</dt>
          <dd>{`${job.visit} (${job.zone})`}</dd>
          <dt>Address</dt>
          <dd>{job.address}</dd>
          {job.access ? (
            <>
              <dt>Access</dt>
              <dd>{job.access}</dd>
            </>
          ) : null}
        </dl>
      ) : null}
      {job.times.length ? (
        <Disclosure className="a-times">
          <Button
            slot="trigger"
            className="group block w-full cursor-pointer text-left font-[650]"
          >
            <span className="list-item list-inside [list-style-type:disclosure-closed] group-aria-expanded:[list-style-type:disclosure-open]">
              {`Your times (${job.zone})`}
            </span>
          </Button>
          <DisclosurePanel>
            <ul className="mt-[8px] mb-0 grid list-disc gap-[4px] pl-[1.2em] text-[0.95rem]">
              {byDay(job.times).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </DisclosurePanel>
        </Disclosure>
      ) : null}
      {job.files.length ? (
        <>
          <h3 className={subClass}>Your uploaded files</h3>
          <ul className="a-files mt-[8px] mb-0 grid list-none gap-[4px] pl-0 text-[0.95rem]">
            {job.files.map((f, i) => (
              <li
                key={i}
                className={`flex flex-wrap justify-between gap-x-[12px] gap-y-[4px] rounded-[8px] px-[12px] py-[8px] wrap-anywhere ${tintBox}`}
              >
                <span>{f.name}</span>
                <span className="a-meta text-[0.88rem] text-muted">{`${mb(f.size)}, ${when(f.uploaded_at)}`}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {job.visit ? <UploadForm job={job} n={n} reload={reload} uploaded={uploaded} /> : null}
    </article>
  );
}
