import type { CSSProperties, ReactNode } from "react";
import { Card } from "../components/Card";
import { Wrap } from "../components/Wrap";
import { sectionClass, sectionHeadClass } from "./styles";

// The small product views on each card (decorative: the card's text says the same).
const demo =
  "demo grid min-h-44 content-center gap-2 rounded-lg bg-tint p-4 text-sm leading-snug";
const demoHead =
  "demo-head flex justify-between gap-3 text-xs font-semibold text-muted [&>span:last-child]:flex-none [&>span:last-child]:whitespace-nowrap";
const bubble = "b max-w-[88%] px-2.5 py-2";
const theirs = `${bubble} justify-self-start rounded-xl rounded-bl-sm bg-card`;
const mine = `${bubble} mine justify-self-end rounded-xl rounded-br-sm bg-night text-night-ink`;

function QuoteRow({ letter, w, price, best }: { letter: string; w: string; price: string; best?: boolean }) {
  return (
    <div
      className={`qrow grid grid-cols-[1.25rem_minmax(0,1fr)_4.5rem] items-center gap-2.5 tabular-nums${best ? " best" : ""}`}
    >
      <span>{letter}</span>
      <i
        className={`relative block h-2 overflow-hidden rounded-sm bg-line after:absolute after:inset-y-0 after:left-0 after:w-(--w) after:rounded-sm after:content-[''] ${best ? "after:bg-save" : "after:bg-muted"}`}
        style={{ "--w": w } as CSSProperties}
      />
      <b className={`text-right${best ? " text-save" : ""}`}>{price}</b>
    </div>
  );
}

function LedgerRow({ term, value, keep }: { term: string; value: string; keep?: boolean }) {
  return (
    <div
      className={`flex justify-between gap-3 py-1 tabular-nums ${keep ? "keep border-b-0" : "border-b border-dashed border-line"}`}
    >
      <dt className={keep ? "font-semibold text-ink" : "text-muted"}>{term}</dt>
      <dd className={`m-0 font-semibold${keep ? " text-save" : ""}`}>{value}</dd>
    </div>
  );
}

function Outcome({ view, title, text, metric, metricText }: { view: ReactNode; title: string; text: string; metric: string; metricText: string }) {
  return (
    <Card as="article" className="outcome grid-rows-[auto_1fr_auto] border border-line">
      <div className={demo} aria-hidden="true">
        {view}
      </div>
      <div className="outcome-body grid content-start gap-1.5">
        <h3>{title}</h3>
        <p className="text-muted">{text}</p>
      </div>
      <p className="metric flex items-baseline gap-3.5 border-t border-line pt-4 text-base leading-snug text-muted">
        <b className="flex-none font-serif text-4xl leading-none font-semibold text-ink">{metric}</b>
        <span>{metricText}</span>
      </p>
    </Card>
  );
}

/** What you get: four outcome cards, each pairing a small product view with a result. */
export default function Results() {
  return (
    <section className={`${sectionClass} tint bg-tint`} id="results" aria-labelledby="results-title">
      <Wrap>
        <div className={sectionHeadClass}>
          <h2 id="results-title">What you can hold us to</h2>
        </div>
        <div className="outcomes mt-8 grid grid-cols-1 gap-5 md:mt-12 md:grid-cols-2">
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
            title="Every quote itemized and checked"
            text="Each quote is compared with its benchmark price, and the statement names the source, so you can check it yourself."
            metric="3 to 5"
            metricText="itemized quotes on every job above the amount you set"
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
                <p className="demo-note justify-self-center text-xs text-muted">
                  Approved. The plumber is booked for Wednesday at 1 PM.
                </p>
              </>
            }
            title="You decide, by text or in your portal"
            text="You see the options side by side with Hansen's recommendation. Small jobs under your limit go ahead without asking you."
            metric="1 text"
            metricText="to approve a repair"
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
            text="We never mark up a bill or take a fee from a vendor. Every dollar is on your statement, traced to the vendor's invoice."
            metric="50/50"
            metricText="split of every dollar we save you"
          />
        </div>
        <p className="terms-note mt-5 text-sm text-muted">
          Prospect Horizon Properties is new, so these are the terms we commit to, not results from past customers. The
          examples are illustrations.
        </p>
      </Wrap>
    </section>
  );
}
