import type { Route } from "./+types/vendors";
import type { PageHandle } from "../root";
import { SimpleHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { wrapClass } from "../components/Wrap";
import { VendorForm } from "../vendors/VendorForm";

// /vendors: vendors send the times they could come on site for an estimate. The night contact layout from the
// home page, with a three-step form. Jobs come from /api/jobs; answers go to /api/vendors (worker/index.js).

export const meta: Route.MetaFunction = () => [
  { title: "Send your times for an on-site estimate · Prospect Horizon Properties" },
  { name: "robots", content: "noindex, nofollow" },
  { name: "description", content: "Vendors: send the times you could come on site for an estimate on a Prospect Horizon Properties job." },
  // New with the rebuild: the built page asks for its scripts before the head script below takes the invite key out
  // of the address, so without this each of those requests would carry the key in its Referer header. "origin" sends
  // only the site's address. (The old page leaked it the same way, to site.css only.)
  { name: "referrer", content: "origin" },
];

// Copied word for word from the old page, in the same order, before analytics loads.
const GITHUB_PAGES_REDIRECT = String.raw`/* The old GitHub Pages copy sends visitors to the real site. */ if (/\.github\.io$/.test(location.hostname)) location.replace("https://prospecthorizon.properties/vendors" + location.search);`;

const INVITE_KEY = String.raw`
/* The invite key in a job link is read once, then taken out of the address bar before analytics loads, so it
   never reaches PostHog or the browser history. This tab keeps it, so a refresh still shows the address. */
(() => {
  const q = new URLSearchParams(location.search);
  const job = q.get("job") || "";
  const k = q.get("k") || "";
  let saved = "";
  try {
    if (job && k) sessionStorage.setItem("invite:" + job, k);
    saved = job ? sessionStorage.getItem("invite:" + job) || "" : "";
  } catch (e) { /* private browsing can block storage; the key in the link still works */ }
  window.__invite = { job, k: k || saved };
  if (k) {
    q.delete("k");
    history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash);
  }
})();
`;

export const handle: PageHandle = {
  headScripts: [GITHUB_PAGES_REDIRECT, INVITE_KEY],
  // Recordings leave out the vendor form entirely, and nothing anyone types is recorded. Speed and network
  // measurements are off on this page: PostHog's speed events report the address the page was opened with, invite
  // key included (found on staging, 2026-12-11).
  analytics: {
    // `[data-trigger="Select"]` is React Aria's job list, which opens outside the form (the old native list was
    // never in the page). It shows street addresses to invited vendors, so recordings leave it out too.
    session_recording: { maskAllInputs: true, blockSelector: '.lead-form, .login-form, .vendor-form, [data-trigger="Select"]' },
    capture_performance: false,
  },
};

export default function Vendors() {
  return (
    <>
      <SimpleHeader />
      <main>
        <section
          className="contact vendors min-h-[calc(100vh-var(--header-h))] bg-night py-[clamp(64px,9vw,120px)] text-night-ink"
          aria-labelledby="v-title"
        >
          <div className={`wrap ${wrapClass} form-wrap grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-start gap-[clamp(28px,5vw,72px)] max-[881px]:grid-cols-[minmax(0,1fr)]`}>
            <div className="contact-copy grid min-w-0 gap-[18px]">
              <h1 id="v-title" className="text-t3 leading-[1.1]">Send your times for an on-site estimate</h1>
              <p className="text-t1 leading-[1.5] text-night-muted">
                Tell us about your business, pick the job, and tap every 2-hour window you could arrive. We match your times with the tenants' schedule and confirm one visit with you.
              </p>
              <div className="next mt-[8px] grid gap-[10px]">
                <h2 className="font-sans text-[1.05rem] font-[650] tracking-normal">What happens next</h2>
                <ol className="next-steps m-0 grid list-decimal gap-[6px] pl-[1.3em] text-night-muted">
                  <li>We check your times against the tenants' schedule.</li>
                  <li>We confirm one visit with you, with the street address if you don't have it yet.</li>
                  <li>You inspect the job and upload a written, itemized estimate on your vendor page.</li>
                </ol>
              </div>
              <p className="text-t1 leading-[1.5] text-night-muted">
                Already sent your times? <a className="text-lamp" href="/vendors/sign-in">Sign in to your vendor page</a>.
              </p>
            </div>
            <VendorForm />
          </div>
        </section>
      </main>
      <SiteFooter variant="vendors" />
    </>
  );
}
