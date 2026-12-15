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
// down the left side at 960px and below.
const step = [
  "relative grid min-w-0 content-start gap-[10px] [counter-increment:step]",
  "before:relative before:z-1 before:grid before:size-[40px] before:place-items-center before:rounded-full before:bg-night before:font-sans before:text-[1rem] before:leading-none before:font-[650] before:text-lamp before:shadow-[0_0_0_1px_var(--line)] before:content-[counter(step)]",
  "after:absolute after:top-[20px] after:right-[-16px] after:left-[48px] after:h-[1.5px] after:bg-line after:content-[''] last:after:hidden",
  "max-[961px]:grid-cols-[40px_minmax(0,1fr)] max-[961px]:gap-x-[18px] max-[961px]:gap-y-[6px] max-[961px]:before:row-span-2",
  "max-[961px]:after:top-[48px] max-[961px]:after:right-auto max-[961px]:after:bottom-[-24px] max-[961px]:after:left-[19px] max-[961px]:after:h-auto max-[961px]:after:w-[1.5px]",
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
        <ol className="steps mx-0 mt-[clamp(32px,4vw,56px)] mb-0 grid list-none grid-cols-[repeat(5,minmax(0,1fr))] gap-[24px] p-0 [counter-reset:step] max-[961px]:max-w-[40rem] max-[961px]:grid-cols-[minmax(0,1fr)] max-[961px]:gap-[28px]">
          {STEPS.map(([title, text]) => (
            <li key={title} className={step}>
              <h3 className="text-[1.1rem]">{title}</h3>
              <p className="text-[0.98rem] text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </Wrap>
    </section>
  );
}
