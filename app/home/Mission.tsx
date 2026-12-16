import { Wrap } from "../components/Wrap";
import { sectionClass } from "./styles";

const RULES = [
  ["No monthly fee", "We're paid only from what we save you on a repair."],
  ["No markups", "We never add to a repair bill or take a fee from a vendor."],
  ["Every number is shown", "Quotes, invoices, and the public price range for each job."],
] as const;

/** Our mission: the statement, Hansen's promise, and the three rules. */
export default function Mission() {
  return (
    <section className={sectionClass} id="mission" aria-labelledby="mission-title">
      <Wrap>
        <div className="mission-grid grid grid-cols-1 items-start gap-x-6 gap-y-5 md:grid-cols-12 md:gap-x-12 lg:gap-x-16">
          <h2
            className="mission-label pt-2 font-sans text-base leading-normal font-semibold tracking-normal text-muted md:col-span-3"
            id="mission-title"
          >
            Our mission
          </h2>
          <div className="md:col-span-9">
            <p className="mission-statement font-serif text-3xl leading-tight font-medium tracking-tight text-balance md:text-4xl lg:text-5xl">
              Prospect Horizon Properties handles every repair on your rental, at any hour, at a fair price, and shows
              you every step.
            </p>
            <p className="mission-sub mt-6 max-w-2xl text-xl leading-normal text-muted">
              Hansen, our founder, checks every recommendation before it reaches you, and handles anything urgent
              himself.
            </p>
          </div>
        </div>
        <ul className="rules mx-0 mt-12 mb-0 grid list-none grid-cols-1 gap-8 p-0 md:grid-cols-3 lg:mt-20">
          {RULES.map(([title, text]) => (
            <li key={title} className="grid min-w-0 content-start gap-2 border-t-2 border-ink pt-5">
              <h3>{title}</h3>
              <p className="text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </Wrap>
    </section>
  );
}
