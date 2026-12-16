// /vendors/account: the signed-in vendor's page. Each job they sent times for (their latest times), the confirmed
// visit with the street address, their files, and the upload form. Everything comes from GET /api/vendor/me once
// the page is in the browser; the page built ahead of time shows "Loading your jobs…".

import { useCallback, useEffect, useRef, useState } from "react";
import type { Route } from "./+types/vendor-account";
import type { PageHandle } from "../root";
import { Button, LinkButton } from "../components/Button";
import { Card } from "../components/Card";
import { NightPage, nightCopyClass, nightH1Class } from "../components/NightPage";
import { StatusMessage } from "../components/StatusMessage";
import { track } from "../lib/analytics";
import { JobCard, type VendorJob } from "../vendor-account/JobCard";
import { VENDOR_ANALYTICS } from "../vendor-account/shared";

export const meta: Route.MetaFunction = () => [
  { title: "Your vendor page · Prospect Horizon Properties" },
  { name: "robots", content: "noindex, nofollow" },
];

export const handle: PageHandle = {
  headScripts: [
    `/* "?signed_in=1" comes from the sign-in step. It's noted, then taken out of the address before analytics loads. */
(() => {
  const q = new URLSearchParams(location.search);
  window.__justSignedIn = q.has("signed_in");
  if (window.__justSignedIn) { q.delete("signed_in"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "")); }
})();`,
  ],
  analytics: VENDOR_ANALYTICS,
};

type Who = { business_name: string; email: string };
type View =
  | { kind: "loading" }
  | { kind: "message"; heading: string; text: string; link?: readonly [string, string] }
  | { kind: "jobs"; jobs: VendorJob[]; forms: number[]; thanks?: string };

export default function VendorAccount() {
  const [view, setView] = useState<View>({ kind: "loading" });
  const [who, setWho] = useState<Who | null>(null);
  // Each load builds the cards afresh (new keys), as the old page did, so the upload forms start empty again.
  const [loads, setLoads] = useState(0);
  const tracked = useRef(false);
  // Upload forms are numbered across the visit, as before (#a-file-1, then #a-file-2 after a reload, …).
  const formCount = useRef(0);

  const load = useCallback(async () => {
    const message = (heading: string, text: string, link?: readonly [string, string]) =>
      setView({ kind: "message", heading, text, link });
    let res: Response;
    try {
      res = await fetch("/api/vendor/me", { headers: { Accept: "application/json" }, cache: "no-store" });
    } catch {
      message("We couldn't load your page", "Check your connection, then refresh this page.");
      return;
    }
    if (res.status === 401) {
      message("You're signed out", "Get a sign-in link sent to your email. It takes a few seconds.", ["/vendors/sign-in", "Get a sign-in link"]);
      setWho(null);
      return;
    }
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; vendor?: Who; jobs?: VendorJob[] };
    if (!data.ok || !data.vendor || !data.jobs) {
      message("We couldn't load your page", "Refresh this page in a minute.");
      return;
    }
    setWho(data.vendor);
    if (!data.jobs.length) {
      message("No jobs yet", "Jobs appear here after you send your times for one.", ["/vendors", "Send your times"]);
      return;
    }
    setLoads((n) => n + 1);
    const forms = data.jobs.map((job) => (job.visit ? ++formCount.current : 0));
    setView({ kind: "jobs", jobs: data.jobs, forms });
  }, []);

  // After an upload: reload, then thank the vendor at the top of the first job.
  const uploaded = useCallback(
    async (count: number) => {
      await load();
      const thanks = `Thanks. We got ${count === 1 ? "your file" : `your ${count} files`}.`;
      setView((v) => (v.kind === "jobs" ? { ...v, thanks } : v));
    },
    [load],
  );

  useEffect(() => {
    if (!tracked.current) {
      tracked.current = true;
      if ((window as unknown as { __justSignedIn?: boolean }).__justSignedIn) track("vendor_signed_in", {});
    }
    void load();
  }, [load]);

  const signOut = async () => {
    await fetch("/api/vendor/sign-out", { method: "POST" }).catch(() => {});
    location.href = "/vendors/sign-in";
  };

  return (
    <NightPage titleId="a-title">
      <div className={nightCopyClass}>
        <h1 id="a-title" className={nightH1Class}>Your vendor page</h1>
        {who ? <p id="a-who">{`Signed in as ${who.business_name} (${who.email}).`}</p> : null}
        <p>After your visit, upload your written estimate under the job. A PDF works best. Photos of a paper estimate work too.</p>
        <p>
          Questions? Text or call <a href="sms:+14704704669" className="whitespace-nowrap">(470) 470-4669</a>.
        </p>
        {who ? (
          <Button variant="ghost" id="a-signout" className="a-signout justify-self-start" onPress={signOut}>
            Sign out
          </Button>
        ) : null}
      </div>
      <div className="a-jobs v-account grid min-w-0 gap-5" id="a-jobs" aria-live="polite">
        {view.kind === "loading" ? (
          <Card className="lead-form">
            <StatusMessage kind="working" id="a-loading">Loading your jobs…</StatusMessage>
          </Card>
        ) : view.kind === "message" ? (
          <Card className="lead-form" title={view.heading}>
            <p>{view.text}</p>
            {view.link ? (
              <p>
                <LinkButton variant="lamp" href={view.link[0]}>{view.link[1]}</LinkButton>
              </p>
            ) : null}
          </Card>
        ) : (
          view.jobs.map((job, i) => (
            <JobCard
              key={`${loads}-${job.slug}`}
              job={job}
              n={view.forms[i]}
              thanks={i === 0 ? view.thanks : undefined}
              reload={load}
              uploaded={uploaded}
            />
          ))
        )}
      </div>
    </NightPage>
  );
}
