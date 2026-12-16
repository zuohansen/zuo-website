// The small card page the Worker used to write itself (`miniPage` in the old worker/index.js): a daylight
// background in light mode and the night one in dark mode, one card in the middle, the brand line (ink on daylight,
// amber on night) and a heading. Used by /vendors/continue and /visits/confirm, and by the answers to their buttons. It has no site header or footer, as before: these pages
// load no analytics, and the footer's analytics notice would be wrong on them.

import type { ReactNode } from "react";
import { Card, cardTitleClass } from "../components/Card";
import { SITE_NAME } from "./page-data";

export function MiniPage({ heading, children }: { heading?: string; children?: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-paper p-6 text-ink dark:bg-night dark:text-night-ink">
      {/* "lead-form" stays as a plain class: PostHog recordings block it (these pages load no analytics anyway). */}
      <Card className="lead-form w-full max-w-md">
        <p className="font-serif font-semibold text-ink dark:text-lamp">{SITE_NAME}</p>
        {heading ? (
          <h1 id="mini-title" className={cardTitleClass}>
            {heading}
          </h1>
        ) : null}
        {children}
      </Card>
    </main>
  );
}
