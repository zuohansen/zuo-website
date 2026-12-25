// "Book your intro call" (board card #18, Hansen 2026-12-16): right after a lead sends the contact form, they can book
// a 30-minute intro call at once, instead of waiting for an email back. The booking page is Hansen's Google Calendar
// appointment schedule (Hansen's choice, 2026-12-16): Google shows only the times he has marked available, applies
// the 36-hour notice and the 2-a-day limit, adds a Google Meet link and emails both sides the invitation.
//
// INTRO_BOOKING_URL is the schedule's public booking page (Hansen's link of 2026-12-16, followed to Google's full
// address, which the embed needs); INTRO_BOOKING_LINK is his short link, for opening it in a new tab. While the URL is
// empty, nothing shows.

import { useEffect } from "react";
import { track } from "../lib/analytics";
import { useLocale, type Locale } from "../i18n/locale";

export const INTRO_BOOKING_URL =
  "https://calendar.google.com/calendar/appointments/schedules/AcZssZ06i-8INhorH7WSl5n77mhu7c96yaEOnUI-1kzHpZFmQ0tedcrwy4GoZUNT5hqm_oQe8bRRoZS2";
export const INTRO_BOOKING_LINK = "https://calendar.app.google/ETWLNXf7DsEbw4na9";

/** Google's embed address for a booking page: the same page with gv=true (Google's own "website embed" option). */
// hl asks Google for the page's language (es-419 is Latin American Spanish).
const GOOGLE_HL: Record<Locale, string> = { en: "en", zh: "zh-CN", es: "es-419" };
const embedUrl = (url: string, locale: Locale) => `${url}${url.includes("?") ? "&" : "?"}gv=true&hl=${GOOGLE_HL[locale]}`;

/** The step's words, in the page's language (contactMessages[locale].book). */
export type BookMessages = {
  title: string;
  text: (first: string) => string;
  frameTitle: string;
  cantSee: string;
  open: string;
  end: string;
};

export function BookIntro({ first, messages: t }: { first: string; messages: BookMessages }) {
  const locale = useLocale();
  useEffect(() => {
    if (INTRO_BOOKING_URL) track("intro_booking_shown");
  }, []);
  if (!INTRO_BOOKING_URL) return null;
  return (
    <div className="book-intro grid gap-3 border-t border-line pt-4" id="c-book">
      <h3 className="text-lg font-semibold">{t.title}</h3>
      <p>{t.text(first)}</p>
      <iframe
        src={embedUrl(INTRO_BOOKING_URL, locale)}
        title={t.frameTitle}
        className="h-160 w-full rounded-lg border border-line bg-white"
        loading="lazy"
      />
      <p className="text-sm text-muted">
        {t.cantSee}{" "}
        <a href={INTRO_BOOKING_LINK} target="_blank" rel="noopener" onClick={() => track("intro_booking_opened")}>
          {t.open}
        </a>
        {t.end}
      </p>
    </div>
  );
}
