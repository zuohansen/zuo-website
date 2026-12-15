// What /vendors/sign-in and /vendors/account share: the night "contact" layout (copy on the left, cards on the
// right), the PostHog settings, and the email check.

import type { ReactNode } from "react";
import { SimpleHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { Wrap } from "../components/Wrap";

/** PostHog on both pages, as before: recordings leave out every form and the vendor's jobs, nothing anyone types
 *  is recorded, speed and network measurements are off, and only the named events are sent (clicks here could
 *  carry a vendor's details). */
export const VENDOR_ANALYTICS = {
  session_recording: { maskAllInputs: true, blockSelector: ".lead-form, .login-form, .vendor-form, .v-account, .contact-copy" },
  capture_performance: false,
  autocapture: false,
};

/** The old `.contact-copy` (night text beside the card). "contact-copy" stays as a plain class for PostHog. */
export const contactCopyClass =
  "contact-copy grid min-w-0 gap-[18px] [&>p]:text-t1 [&>p]:leading-[1.5] [&>p]:text-night-muted [&_a]:text-lamp";

/** The page: simple header, the night section (old `.contact.vendors` and `.form-wrap`), the vendor footer. */
export function VendorShell({ titleId, children }: { titleId: string; children: ReactNode }) {
  return (
    <>
      <SimpleHeader />
      <main>
        <section
          className="contact vendors min-h-[calc(100vh-var(--header-h))] bg-night py-[clamp(64px,9vw,120px)] text-night-ink"
          aria-labelledby={titleId}
        >
          <Wrap className="form-wrap grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-start gap-[clamp(28px,5vw,72px)] max-[881px]:grid-cols-[minmax(0,1fr)]">
            {children}
          </Wrap>
        </section>
      </main>
      <SiteFooter variant="vendor-pages" />
    </>
  );
}

/** The page heading: the old `.vendors h1`. */
export const vendorH1Class = "text-t3 leading-[1.1]";

/** The same email check as the vendors page and the server. */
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
