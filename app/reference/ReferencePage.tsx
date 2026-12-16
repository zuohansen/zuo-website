import { COLOUR_GROUPS, DARK_STYLE, LIGHT_STYLE } from "./tokens";
import { BORDERS, CORNERS, LEADINGS, SCREENS, SHADOWS, SPACING, TEXT_SIZES, WEIGHTS } from "./scales";
import { Parts } from "./Parts";

const SAMPLE = "Maintenance handled before morning";
const NAV = [
  ["text", "Text"],
  ["spacing", "Spacing"],
  ["corners", "Corners"],
  ["borders", "Borders and shadows"],
  ["colours", "Colours"],
  ["parts", "Parts"],
] as const;

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="grid gap-6 border-t border-line py-12 md:py-16">
      <div className="grid gap-2">
        <h2>{title}</h2>
        {intro ? <p className="max-w-prose text-muted">{intro}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** A box that always shows one theme, whatever the device is set to. */
function ThemePanel({ theme, children }: { theme: "light" | "dark"; children: React.ReactNode }) {
  return (
    <div
      data-theme={theme}
      style={theme === "dark" ? DARK_STYLE : LIGHT_STYLE}
      className="min-w-0 overflow-hidden rounded-2xl border border-line bg-paper text-ink"
    >
      <div className="border-b border-line bg-tint px-4 py-2 text-sm font-semibold capitalize text-muted">{theme}</div>
      {children}
    </div>
  );
}

function Swatches({ theme }: { theme: "light" | "dark" }) {
  return (
    <div className="grid gap-8 p-4 md:p-6">
      {COLOUR_GROUPS.map((g) => (
        <div key={g.title} className="grid gap-3">
          <div>
            <h3>{g.title}</h3>
            <p className="text-sm text-muted">{g.note}</p>
          </div>
          <ul className="m-0 grid list-none gap-2 p-0">
            {g.swatches.map((s) => (
              <li key={s.name} className="flex items-center gap-3">
                <span
                  className="h-12 w-12 shrink-0 rounded-lg border border-line"
                  style={{ background: theme === "light" ? s.light : s.dark }}
                />
                <span className="min-w-0 text-sm">
                  <code className="font-semibold">{s.name}</code> <span className="text-muted">{theme === "light" ? s.light : s.dark}</span>
                  <br />
                  <span className="text-muted">{s.use}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function ReferencePage() {
  return (
    <main className="mx-auto max-w-site px-5 pb-24 pt-12 md:pt-16">
      <header className="grid gap-3 pb-8">
        <p className="text-sm font-semibold text-muted">Staging and local only. Not on the real site.</p>
        <h1>Design reference</h1>
        <p className="max-w-prose text-lg text-muted">
          The sizes, colours and shared parts the site is built from. Every size is one of Tailwind's standard steps. Colours come from the
          settings in app.css, and the parts come from app/components.
        </p>
        <nav aria-label="On this page" className="flex flex-wrap gap-x-5 text-sm">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="inline-flex min-h-11 items-center">
              {label}
            </a>
          ))}
        </nav>
      </header>

      <Section
        id="text"
        title="Text scale"
        intro="Body text is 16px (text-base). Headlines use text-h1 and text-h2, which step up through these sizes as the screen widens. Public Sans is the body font, Source Serif 4 is for headlines."
      >
        <div
          className="grid gap-6 overflow-x-auto outline-(color:--focus) outline-offset-2 focus-visible:outline-2"
          tabIndex={0}
          role="region"
          aria-label="Text sizes, scrolls sideways on narrow screens"
        >
          <table className="w-full min-w-xl border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-sm text-muted">
                <th className="py-2 pr-4 font-semibold">Name</th>
                <th className="py-2 pr-4 font-semibold">Pixels</th>
                <th className="py-2 pr-4 font-semibold">Public Sans</th>
                <th className="py-2 font-semibold">Source Serif 4</th>
              </tr>
            </thead>
            <tbody>
              {TEXT_SIZES.map((t) => (
                <tr key={t.name} className="border-b border-line align-baseline">
                  <td className="whitespace-nowrap py-3 pr-4 text-sm"><code>{t.name}</code></td>
                  <td className="py-3 pr-4 text-sm text-muted">{t.px}px</td>
                  <td className={`py-3 pr-4 font-sans ${t.cls}`}>{SAMPLE}</td>
                  <td className={`py-3 font-serif ${t.cls}`}>{SAMPLE}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-3">
          <h3>Headlines</h3>
          <p className="text-h1 font-serif font-semibold">text-h1: {SAMPLE}</p>
          <p className="text-h2 font-serif font-semibold">text-h2: {SAMPLE}</p>
          <p className="text-sm text-muted">Resize the window to watch them step up at 640, 1024 and 1280px (h1) and 768 and 1024px (h2).</p>
        </div>
        <div className="grid gap-3">
          <h3>Weights</h3>
          <div className="grid gap-2 md:grid-cols-2">
            {WEIGHTS.map((w) => (
              <p key={w.name} className="text-lg">
                <code className="text-sm text-muted">{w.name} {w.value}</code>
                <br />
                <span className={`font-sans ${w.cls}`}>Public Sans: {SAMPLE}</span>
                <br />
                <span className={`font-serif ${w.cls}`}>Source Serif 4: {SAMPLE}</span>
              </p>
            ))}
          </div>
        </div>
        <div className="grid gap-3">
          <h3>Line heights</h3>
          <p className="text-sm text-muted">Each text size comes with its own line height. These are the other steps, shown at text-base.</p>
          <div className="grid gap-4 md:grid-cols-3">
            {LEADINGS.map((l) => (
              <div key={l.name} className="grid gap-2 rounded-2xl border border-line p-4">
                <code className="text-sm">
                  {l.name} <span className="text-muted">{l.value}</span>
                </code>
                <p className={`text-base ${l.cls}`}>{SAMPLE}. Two lines of text show how the lines sit above and below each other.</p>
              </div>
            ))}
          </div>
        </div>
      </Section>

      <Section id="spacing" title="Spacing" intro="Padding, margins, gaps and sizes move in steps of 4px. Step 4 is 16px.">
        <ul className="m-0 grid list-none gap-2 p-0">
          {SPACING.map((s) => (
            <li key={s.name} className="flex items-center gap-4 text-sm">
              <span className="w-24 shrink-0">
                <code>{s.name}</code> <span className="text-muted">{s.px}px</span>
              </span>
              <span className={`block h-4 rounded-sm bg-lamp ${s.cls}`} />
            </li>
          ))}
        </ul>
        <div className="grid gap-2">
          <h3>Screen widths</h3>
          <p className="text-sm text-muted">Layouts are mobile first: md:… applies from 768px up.</p>
          <ul className="m-0 flex list-none flex-wrap gap-3 p-0 text-sm">
            {SCREENS.map((s) => (
              <li key={s.name} className="rounded-md border border-line px-3 py-1">
                <code>{s.name}</code> <span className="text-muted">{s.px}px</span>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section id="corners" title="Corners" intro="Buttons and fields use rounded-lg, cards use rounded-2xl, chips and small tags use rounded-md.">
        <ul className="m-0 grid list-none grid-cols-2 gap-4 p-0 md:grid-cols-3 lg:grid-cols-6">
          {CORNERS.map((c) => (
            <li key={c.name} className="grid gap-2 text-sm">
              <span className={`block h-20 border-2 border-lamp bg-tint ${c.cls}`} />
              <span>
                <code>{c.name}</code> <span className="text-muted">{c.px === "full" ? "full" : `${c.px}px`}</span>
                {c.use ? <span className="block text-muted">{c.use}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="borders"
        title="Borders and shadows"
        intro="Borders are 1px (border) or 2px (border-2). Shadows are Tailwind's four standard steps. Today the pop-up lists use shadow-lg, and the log-in dialog and the calculator card use shadow-xl."
      >
        <ul className="m-0 grid list-none grid-cols-2 gap-4 p-0 md:grid-cols-4">
          {BORDERS.map((b) => (
            <li key={b.name} className="grid gap-2 text-sm">
              <span className={`block h-20 rounded-lg border-ink bg-card ${b.cls}`} />
              <span>
                <code>{b.name}</code> <span className="text-muted">{b.px}px</span>
              </span>
            </li>
          ))}
        </ul>
        <ul className="m-0 grid list-none grid-cols-2 gap-6 p-0 md:grid-cols-4">
          {SHADOWS.map((sh) => (
            <li key={sh.name} className="grid gap-3 text-sm">
              <span className={`block h-20 rounded-2xl border border-line bg-card ${sh.cls}`} />
              <code>{sh.name}</code>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="colours"
        title="Colours"
        intro="Only these colours exist; Tailwind's own palette is switched off. Each has one name for both themes: bg-paper, text-ink, border-line."
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <ThemePanel theme="light">
            <Swatches theme="light" />
          </ThemePanel>
          <ThemePanel theme="dark">
            <Swatches theme="dark" />
          </ThemePanel>
        </div>
      </Section>

      <Section id="parts" title="Parts" intro="The shared parts from app/components, as they are now, in light and dark.">
        <div className="grid gap-6 lg:grid-cols-2">
          <ThemePanel theme="light">
            <Parts suffix="light" />
          </ThemePanel>
          <ThemePanel theme="dark">
            <Parts suffix="dark" />
          </ThemePanel>
        </div>
      </Section>
    </main>
  );
}
