// What /vendors/sign-in and /vendors/account share: the PostHog settings and the email check. The page layout is
// NightPage (components/NightPage.tsx).

/** PostHog on both pages, as before: recordings leave out every form and the vendor's jobs, nothing anyone types
 *  is recorded, speed and network measurements are off, and only the named events are sent (clicks here could
 *  carry a vendor's details). */
export const VENDOR_ANALYTICS = {
  session_recording: { maskAllInputs: true, blockSelector: ".lead-form, .login-form, .vendor-form, .v-account, .contact-copy" },
  capture_performance: false,
  autocapture: false,
};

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
