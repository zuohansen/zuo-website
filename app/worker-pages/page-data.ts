// The data the Worker puts into a page built ahead of time (a "shell"). The Worker checks the link first, then
// serves the shell with a <script type="application/json" id="page-data"> block in <head> (see `shellPage` in
// worker/index.js). The page reads it once in the browser. At build time there is no data, so the page renders
// only its frame; React then fills it in as it starts.
//
// These pages load no analytics, so nothing here (business names, contact names, times) can reach PostHog.

import { useEffect, useSyncExternalStore } from "react";

export const SITE_NAME = "Prospect Horizon Properties";

/** /vendors/continue and the answers of POST /api/vendor/session. */
export type ContinueData =
  | { view: "continue"; title: string; t: string; days: number }
  | { view: "incomplete"; title: string }
  | { view: "expired"; title: string }
  | { view: "wrong-site"; title: string };

/** /visits/confirm and the answers of POST /api/visits/confirm. */
export type ConfirmData =
  | {
      view: "pick";
      title: string;
      t: string;
      business: string;
      contact: string;
      job: string;
      city: string;
      state: string;
      zone: string;
      options: { start: string; label: string }[];
      selected: string;
      confirmed: string;
      maxNote: number;
    }
  | { view: "invalid"; title: string }
  | { view: "wrong-site"; title: string }
  | { view: "pick-time"; title: string; t: string }
  | { view: "done"; title: string; business: string; when: string; zone: string; contact: string; note: boolean }
  | { view: "not-sent"; title: string; when: string; contact: string; phone: string };

let cached: unknown = undefined;
function readData(): unknown {
  if (cached === undefined) {
    const el = document.getElementById("page-data");
    try {
      cached = el ? JSON.parse(el.textContent || "null") : null;
    } catch {
      cached = null;
    }
  }
  return cached;
}
const subscribe = () => () => {};

/** The Worker's data for this page, or null while the page is being built (and on the first, hydrating render). */
export function usePageData<T extends { title: string }>(): T | null {
  const data = useSyncExternalStore(subscribe, readData, () => null) as T | null;
  // The Worker already wrote this title into the page; this keeps it if React redraws <head>.
  useEffect(() => {
    if (data?.title) document.title = `${data.title} · ${SITE_NAME}`;
  }, [data]);
  return data;
}
