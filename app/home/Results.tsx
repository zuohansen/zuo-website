import type { CSSProperties, ReactNode } from "react";
import { Wrap } from "../components/Wrap";
import { sectionClass, sectionHeadClass } from "./styles";

// The small product views on each card (decorative: the card's text says the same).
const demo =
  "demo grid min-h-[172px] content-center gap-[8px] rounded-[10px] bg-tint p-[16px] text-[0.86rem] leading-[1.4]";
const demoHead =
  "demo-head flex justify-between gap-[12px] text-[0.78rem] font-[650] text-muted [&>span:last-child]:flex-none [&>span:last-child]:whitespace-nowrap";
const bubble = "b max-w-[88%] px-[10px] py-[7px]";
const theirs = `${bubble} justify-self-start rounded-[12px_12px_12px_4px] bg-card`;
const mine = `${bubble} mine justify-self-end rounded-[12px_12px_4px_12px] bg-night text-night-ink`;

function QuoteRow({ letter, w, price, best }: { letter: string; w: string; price: string; best?: boolean }) {
  return (
    <div
      className={`qrow grid grid-cols-[1.1rem_minmax(0,1fr)_4.4rem] items-center gap-[10px] tabular-nums${best ? " best" : ""}`}
    >
      <span>{letter}</span>
      <i
        className={`relative block h-[8px] overflow-hidden rounded-[4px] bg-line after:absolute after:inset-y-0 after:left-0 after:w-(--w) after:rounded-[4px] after:content-[''] ${best ? "after:bg-save" : "after:bg-muted"}`}
        style={{ "--w": w } as CSSProperties}
      />
      <b className={`text-right${best ? " text-save" : ""}`}>{price}</b>
    </div>
  );
}

function LedgerRow({ term, value, keep }: { term: string; value: string; keep?: boolean }) {
  return (
    <div
      className={`flex justify-between gap-[12px] py-[4px] tabular-nums ${keep ? "keep border-b-0" : "border-b border-dashed border-line"}`}
    >
      <dt className={keep ? "font-[650] text-ink" : "text-muted"}>{term}</dt>
      <dd className={`m-0 font-[650]${keep ? " text-save" : ""}`}>{value}</dd>
    </div>
  );
}

function Outcome({ view, title, text, metric, metricText }: { view: ReactNode; title: string; text: string; metric: string; metricText: string }) {
  return (
    <article className="outcome grid min-w-0 grid-rows-[auto_1fr_auto] gap-[18px] rounded-[14px] border border-line bg-card p-[22px]">
      <div className={demo} aria-hidden="true">
        {view}
      </div>
      <div className="outcome-body grid content-start gap-[6px]">
        <h3>{title}</h3>
        <p className="text-muted">{text}</p>
      </div>
      <p className="metric flex items-baseline gap-[14px] border-t border-line pt-[16px] text-[0.95rem] leading-[1.4] text-muted">
        <b className="flex-none font-serif text-[2.3rem] leading-none font-semibold text-ink">{metric}</b>
        <span>{metricText}</span>
      </p>
    </article>
  );
}

/** What you get: four outcome cards, each pairing a small product view with a result. */
export default function Results() {
  return (
    <section className={`${sectionClass} tint bg-tint`} id="results" aria-labelledby="results-title">
      <Wrap>
        <div className={sectionHeadClass}>
          <h2 id="results-title">What you get</h2>
        </div>
        <div className="outcomes mt-[clamp(32px,4vw,56px)] grid grid-cols-[repeat(2,minmax(0,1fr))] gap-[20px] max-[761px]:grid-cols-[minmax(0,1fr)]">
          <Outcome
            view={
              <>
                <div className={demoHead}>
                  <span>Replace the tank water heater</span>
                  <span>Benchmark: $882 to $1,826</span>
                </div>
                <QuoteRow letter="A" w="28%" price="$1,150" best />
                <QuoteRow letter="B" w="46%" price="$1,320" />
                <QuoteRow letter="C" w="63%" price="$1,480" />
              </>
            }
            title="Every price checked"
            text="Each quote is compared with the published benchmark price for that job in your area, so you can check it yourself."
            metric="3"
            metricText="competitive quotes on every job above the amount you set"
          />
          <Outcome
            view={
              <>
                <div className={demoHead}>
                  <span>Your tenant and Prospect Horizon Properties</span>
                  <span>Tuesday, 2:14 AM</span>
                </div>
                <p className={theirs}>There's water on the floor by the water heater.</p>
                <p className={mine}>
                  Let's stop it first. Turn the valve on the cold-water pipe at the top of the heater to off, and tell
                  me when it's done.
                </p>
                <p className={theirs}>Done.</p>
              </>
            }
            title="Answers at any hour"
            text="Your tenant gets help right away, and real emergencies go straight to Hansen."
            metric="Minutes"
            metricText="to answer your tenant, day or night"
          />
          <Outcome
            view={
              <>
                <div className={demoHead}>
                  <span>A text to you</span>
                  <span>Tuesday, 9:06 AM</span>
                </div>
                <p className={theirs}>
                  Hansen recommends quote A: $1,150, which is $204 under the benchmark. Reply YES to approve.
                </p>
                <p className={mine}>YES</p>
                <p className="demo-note justify-self-center text-[0.78rem] text-muted">
                  Approved. The plumber is booked for Wednesday at 1 PM.
                </p>
              </>
            }
            title="Decisions by text"
            text="You see the options side by side with Hansen's recommendation. Small jobs under your limit go ahead without asking you."
            metric="1 text"
            metricText="to approve a repair"
          />
          <Outcome
            view={
              <>
                <div className={demoHead}>
                  <span>Your statement</span>
                  <span>Water heater</span>
                </div>
                <dl className="mini-ledger m-0 grid">
                  <LedgerRow term="Benchmark" value="$1,354" />
                  <LedgerRow term="Price paid" value="$1,150" />
                  <LedgerRow term="Saving" value="$204" />
                  <LedgerRow term="Our share, 50%" value="$102" />
                  <LedgerRow term="You keep" value="$102" keep />
                </dl>
              </>
            }
            title="We split every saving with you"
            text="We never mark up a bill or take a fee from a vendor. Every job's numbers are on your statement."
            metric="50/50"
            metricText="split of every dollar we save you"
          />
        </div>
        <p className="terms-note mt-[20px] text-[0.92rem] text-muted">
          Prospect Horizon Properties is new, so these are the terms we commit to, not results from past customers. The
          examples are illustrations.
        </p>
      </Wrap>
    </section>
  );
}
