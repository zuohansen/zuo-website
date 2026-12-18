import { Wrap } from "../components/Wrap";
import { sectionClass, sectionHeadClass } from "./styles";

const STEPS = [
  ["Your tenant reports the problem", "By text, phone call or photo, at any hour."],
  [
    "We work out what's wrong, and what's been done before",
    "Our AI Property Manager asks the right questions and walks the tenant through simple fixes. It reads the home's repair history, from before you owned it and since, so nothing is fixed twice. Real emergencies go straight to Hansen.",
  ],
  [
    "We line up 3 to 5 vendors",
    "We ask local vendors for itemized quotes and book their on-site inspections at times that suit your tenant.",
  ],
  [
    "We check every quote",
    "Each one is checked line by line against the benchmark price and the home's history. Hansen recommends one.",
  ],
  [
    "You approve, by text or in your owner portal",
    "You see the quotes side by side, with Hansen's recommendation. Small jobs under an amount you set go ahead without asking you.",
  ],
  [
    "The job is done and checked",
    "Your tenant confirms the fix. We match the vendor's own invoice and the before and after photos against the quote, and you get all three.",
  ],
] as const;

// Each step's number is a navy disc (a CSS counter), joined to the next step by a line: across on wide screens,
// down the left side below 1280px.
const step = [
  "relative grid min-w-0 grid-cols-[auto_minmax(0,1fr)] content-start gap-x-4 gap-y-1.5 [counter-increment:step] xl:grid-cols-1 xl:gap-y-2.5",
  "before:relative before:z-1 before:row-span-2 before:grid before:size-10 before:place-items-center before:rounded-full before:bg-night before:font-sans before:text-base before:leading-none before:font-semibold before:text-lamp before:ring-1 before:ring-line before:content-[counter(step)] xl:before:row-span-1",
  "after:absolute after:top-12 after:-bottom-6 after:left-5 after:w-0.5 after:-translate-x-1/2 after:bg-line after:content-[''] last:after:hidden xl:after:top-5 xl:after:-right-4 xl:after:bottom-auto xl:after:left-12 xl:after:h-0.5 xl:after:w-auto xl:after:translate-x-0 xl:after:-translate-y-1/2",
].join(" ");

/** How it works: from a tenant's text to a finished job, in six steps. */
export default function How() {
  return (
    <section className={sectionClass} id="how" aria-labelledby="how-title">
      <Wrap>
        <div className={sectionHeadClass}>
          <h2 id="how-title">From a tenant's text to a finished job</h2>
          <p>
            You never have to be there. Your tenant books the visits, Hansen checks every recommendation, and you see every
            step.
          </p>
        </div>
        <ol className="steps mx-0 mt-8 mb-0 grid max-w-2xl list-none grid-cols-1 gap-7 p-0 [counter-reset:step] md:mt-12 xl:max-w-none xl:grid-cols-6 xl:gap-6">
          {STEPS.map(([title, text]) => (
            <li key={title} className={step}>
              <h3 className="text-lg">{title}</h3>
              <p className="text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </Wrap>
    </section>
  );
}
