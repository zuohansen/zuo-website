import { Wrap } from "../components/Wrap";
import { sectionClass, sectionHeadClass } from "./styles";

const STEPS = [
  ["Your tenant reports the problem", "By text, phone call or photo, at any hour."],
  [
    "Our AI Property Manager works out what's wrong",
    "It asks the right questions and walks the tenant through simple fixes. Real emergencies go straight to Hansen.",
  ],
  [
    "We get 3 quotes, and Hansen checks them",
    "Our AI Property Manager gathers the quotes and compares each one with the published benchmark price for that job in your area. Hansen checks every one.",
  ],
  [
    "You approve by text",
    "You see the quotes side by side, with Hansen's recommendation. Small jobs under an amount you set go ahead without asking you.",
  ],
  [
    "The job is done and checked",
    "Your tenant lets the vendor in and confirms the fix. You get the invoice with before and after photos.",
  ],
] as const;

// Each step's number is a navy disc (a CSS counter), joined to the next step by a line: across on wide screens,
// down the left side below 1024px.
const step = [
  "relative grid min-w-0 grid-cols-[auto_minmax(0,1fr)] content-start gap-x-4 gap-y-1.5 [counter-increment:step] lg:grid-cols-1 lg:gap-y-2.5",
  "before:relative before:z-1 before:row-span-2 before:grid before:size-10 before:place-items-center before:rounded-full before:bg-night before:font-sans before:text-base before:leading-none before:font-semibold before:text-lamp before:ring-1 before:ring-line before:content-[counter(step)] lg:before:row-span-1",
  "after:absolute after:top-12 after:-bottom-6 after:left-5 after:w-0.5 after:-translate-x-1/2 after:bg-line after:content-[''] last:after:hidden lg:after:top-5 lg:after:-right-4 lg:after:bottom-auto lg:after:left-12 lg:after:h-0.5 lg:after:w-auto lg:after:translate-x-0 lg:after:-translate-y-1/2",
].join(" ");

/** How it works: from a tenant's text to a finished job, in five steps. */
export default function How() {
  return (
    <section className={sectionClass} id="how" aria-labelledby="how-title">
      <Wrap>
        <div className={sectionHeadClass}>
          <h2 id="how-title">From a tenant's text to a finished job</h2>
          <p>
            You never have to be there. Your tenant books the visit at a time that suits them, and you see every step by
            text.
          </p>
        </div>
        <ol className="steps mx-0 mt-8 mb-0 grid max-w-2xl list-none grid-cols-1 gap-7 p-0 [counter-reset:step] md:mt-12 lg:max-w-none lg:grid-cols-5 lg:gap-6">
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
