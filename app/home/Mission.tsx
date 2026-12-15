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
        <div className="mission-grid grid grid-cols-[minmax(0,3fr)_minmax(0,9fr)] items-start gap-x-[clamp(24px,5vw,72px)] gap-y-[20px] max-[821px]:grid-cols-[minmax(0,1fr)]">
          <h2
            className="mission-label pt-[0.5em] font-sans text-[1rem] leading-[1.5] font-[650] tracking-[0] text-muted"
            id="mission-title"
          >
            Our mission
          </h2>
          <div>
            <p className="mission-statement font-serif text-[clamp(1.9rem,3.8vw,3.1rem)] leading-[1.16] font-medium tracking-[-0.015em] text-balance">
              Prospect Horizon Properties handles every repair on your rental, at any hour, at a fair price, and shows
              you every step.
            </p>
            <p className="mission-sub mt-[24px] max-w-[40em] text-t1 leading-[1.5] text-muted">
              Hansen, our founder, checks every recommendation before it reaches you, and handles anything urgent
              himself.
            </p>
          </div>
        </div>
        <ul className="rules mx-0 mt-[clamp(48px,6vw,80px)] mb-0 grid list-none grid-cols-[repeat(3,minmax(0,1fr))] gap-[32px] p-0 max-[821px]:grid-cols-[minmax(0,1fr)]">
          {RULES.map(([title, text]) => (
            <li key={title} className="grid min-w-0 content-start gap-[8px] border-t-2 border-ink pt-[20px]">
              <h3>{title}</h3>
              <p className="text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </Wrap>
    </section>
  );
}
