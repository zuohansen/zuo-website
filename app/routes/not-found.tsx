// The page-not-found page. It is built at /404, and the Worker serves it, with status 404, for any address that isn't
// a page or a file (worker/index.js). Night look in light and dark mode, with the home hero's street along the bottom.
// No analytics, no link preview, not listed.

import type { CSSProperties } from "react";
import type { Route } from "./+types/not-found";
import { NightSection, nightCopyClass, nightH1Class } from "../components/NightPage";
import { SimpleHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { GROUND, HOUSES, STARS, WINDOWS, WINDOWS_ON } from "../home/hero-scene";
import { localeFromPath, localizedPath, useLocale } from "../i18n/locale";
import { getMessages } from "../i18n/messages";
import { useT } from "../i18n/useT";

export const meta: Route.MetaFunction = ({ location }) => [
  { title: getMessages(localeFromPath(location.pathname)).notFound.title },
  { name: "robots", content: "noindex, nofollow" },
];

/** The hero's sky, stars and street, still: the same stars, houses and lit windows, with nothing moving. */
function NightStreet() {
  return (
    <div
      className="absolute inset-0 bg-[linear-gradient(180deg,var(--sky-top)_0%,var(--night)_48%,var(--sky-low)_100%)]"
      aria-hidden="true"
    >
      {STARS.map((s, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-night-ink"
          style={{ left: s.left, top: s.top, width: s.size + "px", height: s.size + "px", opacity: s.size > 2 ? 0.8 : 0.5 } as CSSProperties}
        />
      ))}
      <div className="absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(ellipse_at_50%_100%,color-mix(in_srgb,var(--lamp)_50%,transparent),rgb(from_var(--lamp)_r_g_b_/_0)_65%)] opacity-60" />
      <svg
        className="absolute bottom-0 left-0 block h-36 w-full md:h-48 lg:h-60"
        viewBox="0 0 1600 300"
        preserveAspectRatio="xMidYMax slice"
      >
        {HOUSES.map((h, i) => (
          <g key={i}>
            <g className="fill-house">
              <rect {...h.body} />
              {h.gable ? <polygon points={h.gable} /> : null}
              {h.parapet ? <rect {...h.parapet} /> : null}
              {h.chimney ? <rect x={h.chimney.x} y={h.chimney.y} width={12} height={h.chimney.height} /> : null}
            </g>
            {WINDOWS.slice(h.firstWin, h.firstWin + h.winCount).map((w, j) => (
              <rect
                key={j}
                className={WINDOWS_ON[h.firstWin + j] ? "fill-lamp" : "fill-window-off"}
                x={w.x}
                y={w.y}
                width={18}
                height={w.height}
                rx={1.5}
              />
            ))}
          </g>
        ))}
        <rect className="fill-house" x={0} y={GROUND - 4} width={1600} height={4} />
      </svg>
    </div>
  );
}

export default function NotFound() {
  const t = useT();
  const locale = useLocale();
  return (
    <>
      <SimpleHeader languageSwitch />
      <main>
        <NightSection titleId="nf-title" tone="night" className="relative isolate overflow-hidden pb-48 md:pb-60 lg:pb-72">
          <NightStreet />
          <div className={`${nightCopyClass} relative`}>
            <h1 id="nf-title" className={nightH1Class}>
              {t.notFound.heading}
            </h1>
            <p>
              <a href={localizedPath("/", locale)}>{t.common.homeLink}</a>
            </p>
          </div>
        </NightSection>
      </main>
      <SiteFooter variant="vendor-pages" analytics={false} languages />
    </>
  );
}
