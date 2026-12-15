// The small card page the Worker used to write itself (`miniPage` in the old worker/index.js): the night
// background, one white card in the middle, the brand line in amber and a heading. Used by /vendors/continue and
// /visits/confirm, and by the answers to their buttons.

import type { ReactNode } from "react";
import { Button } from "react-aria-components";
import { SITE_NAME } from "./page-data";

export function MiniPage({ heading, children }: { heading?: string; children?: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-night p-6 text-night-ink">
      {/* "lead-form" stays as a plain class: PostHog recordings block it (these pages load no analytics anyway). */}
      <div className="lead-form grid w-[min(460px,100%)] min-w-0 gap-4 rounded-[14px] bg-card p-[clamp(18px,3vw,32px)] text-ink">
        <p className="font-serif font-[650] text-lamp">{SITE_NAME}</p>
        {heading ? <h1 className="text-t2">{heading}</h1> : null}
        {children}
      </div>
    </main>
  );
}

/** The amber button (the old `btn btn-lamp`), as a form's submit button. */
export function LampButton({ children }: { children: ReactNode }) {
  return (
    <Button
      type="submit"
      className="inline-flex min-h-12 cursor-pointer items-center justify-center justify-self-start rounded-lg border-[1.5px] border-transparent bg-lamp px-[22px] py-3 font-sans text-base/[1.2] font-[650] text-lamp-ink transition-[background-color,border-color,color] duration-150 ease-[ease] hovered:bg-lamp-hover"
    >
      {children}
    </Button>
  );
}
