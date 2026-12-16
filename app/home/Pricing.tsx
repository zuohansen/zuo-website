import { useEffect, useRef, useState, type ReactNode } from "react";
import { Card } from "../components/Card";
import { StatusMessage } from "../components/StatusMessage";
import { Wrap } from "../components/Wrap";
import { Link } from "../components/kit/Link";
import { Slider } from "../components/kit/Slider";
import { TextField } from "../components/kit/TextField";
import { fmt, num, RATES, trackOnce } from "./bottom/shared";

// The pricing section: the $0 / 50% / 75% fee list with the rent box, the repair calculator with its price scale drawn
// to scale, what we never charge, and the questions. The calculators work exactly as the old page script did.

/** What the repair calculator shows for a range and a price paid. */
function priceMath(low: number, high: number, paid: number) {
  const mid = (low + high) / 2;
  const ceil = low + RATES.ceiling * (high - low);
  const saved = Math.max(0, mid - paid);
  const share = saved * RATES.share;
  const pct = Math.min(100, Math.max(0, ((paid - low) / (high - low)) * 100));
  return { low, high, paid, mid, ceil, saved, share, keep: saved - share, within: paid <= ceil, pct };
}

/** Where a range input puts a value: inside min and max, on a step counted from min (as the browser does). */
function snap(value: number, min: number, max: number, step: number) {
  const top = Math.max(min, max);
  let v = Math.min(top, Math.max(min, value));
  v = min + Math.round((v - min) / step) * step;
  if (v > top) v -= step;
  return v;
}

const START = { low: "882", high: "1826", paid: "1150" };
const SLIDER_STEP = 10;

/** One of the three money fields above the scale. */
function CalcField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <TextField
      id={id}
      type="number"
      inputMode="decimal"
      value={value}
      onChange={onChange}
      label={label}
      prefix="$"
      inputProps={{ min: "0", step: "1" }}
    />
  );
}

function Fee({ figure, children }: { figure: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 border-t border-solid border-line py-5">
      <dt className="w-21 font-serif text-4xl font-semibold leading-none tabular-nums">{figure}</dt>
      <dd className="m-0 grid min-w-0 gap-2 text-muted [&_b]:font-semibold [&_b]:text-ink">{children}</dd>
    </div>
  );
}

const ledgerRow = "flex items-baseline justify-between gap-4 py-2";
const ledgerDd = "m-0 whitespace-nowrap text-right font-semibold tabular-nums";

export default function Pricing() {
  // The rent box.
  const [rent, setRent] = useState("2000");
  const rentYear = num(rent) > 0 ? num(rent) * 12 : 0;

  // The repair calculator. Like the old script, a bad entry shows a message and leaves the last good figures up.
  const [low, setLow] = useState(START.low);
  const [high, setHigh] = useState(START.high);
  const [paid, setPaid] = useState(START.paid);
  const [msg, setMsg] = useState("");
  const [view, setView] = useState(() => priceMath(+START.low, +START.high, +START.paid));
  const [range, setRange] = useState(() => ({
    min: Math.floor(+START.low * 0.05) * 10,
    max: Math.ceil(+START.high * 0.115) * 10,
  }));
  const [slider, setSlider] = useState(+START.paid);

  function update(lowS: string, highS: string, paidS: string, fromSlider: boolean) {
    const l = num(lowS);
    const h = num(highS);
    const p = num(paidS);
    if (!(l >= 0) || !(h > l)) {
      setMsg("Enter a high end that is more than the low end.");
      return;
    }
    if (!(p >= 0)) {
      setMsg("Enter the price paid.");
      return;
    }
    setMsg("");
    const next = { min: Math.floor(l * 0.05) * 10, max: Math.ceil(h * 0.115) * 10 };
    setRange(next);
    if (!fromSlider) setSlider(snap(p, next.min, next.max, SLIDER_STEP));
    setView(priceMath(l, h, p));
  }

  // The two calculators send their event once per visit, when a value is committed (the inputs' change event).
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const onChange = (event: Event) => {
      const el = event.target as HTMLInputElement;
      if (el.id === "rent") trackOnce("fee_calculator_used", { rent: Number(el.value) || null });
      else if (["calc-low", "calc-high", "calc-paid"].includes(el.id)) trackOnce("savings_calculator_used");
    };
    section.addEventListener("change", onChange);
    return () => section.removeEventListener("change", onChange);
  }, []);

  const pct = view.pct;
  const labelShift = pct < 14 ? "translateX(0)" : pct > 86 ? "translateX(-100%)" : "translateX(-50%)";

  return (
    <section
      ref={sectionRef}
      className="section tint bg-tint py-16 md:py-24 lg:py-28"
      id="pricing"
      aria-labelledby="pricing-title"
    >
      <Wrap>
        <div className="pricing-grid grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] items-start gap-10 md:gap-12 lg:gap-18">
          <div className="pricing-copy grid min-w-0 gap-4">
            <h2 id="pricing-title">No monthly fee. We're paid only when we save you money.</h2>
            <p className="text-xl leading-normal text-muted">
              We look after your tenants, rent and repairs for no monthly fee. When we get a repair done for less than its benchmark price, we split the saving with you 50/50. There are no other fees.
            </p>
            <dl className="fees mx-0 mt-2.5 mb-0 grid border-b border-solid border-line">
              <Fee figure="$0">
                <p>
                  <b>Monthly fee.</b> Tenant messages at any hour, rent collection, repairs and vendors, and your monthly statement are all included. A typical manager charges 10% to 12% of the rent for a single-family home, according to{" "}
                  <Link href="https://homeguide.com/costs/property-management-fees" target="_blank" rel="noopener">
                    HomeGuide
                  </Link>
                  .
                </p>
                <div className="mini-calc grid gap-2 pt-1.5">
                  <TextField
                    id="rent"
                    type="number"
                    inputMode="decimal"
                    value={rent}
                    onChange={setRent}
                    label="Your monthly rent"
                    prefix="$"
                    inputProps={{ min: "0", step: "50" }}
                  />
                  <p className="mini-out text-sm [&_strong]:text-ink [&_strong]:tabular-nums" aria-live="polite">
                    A typical manager: <strong id="rent-low">{fmt(Math.round(rentYear * RATES.typicalLow))}</strong> to{" "}
                    <strong id="rent-high">{fmt(Math.round(rentYear * RATES.typicalHigh))}</strong> a year. With us: <strong>$0</strong> a year.
                  </p>
                </div>
              </Fee>
              <Fee figure="50%">
                <p>
                  <b>Repair savings.</b> For each repair, we look up the published benchmark price for that job in your area. It's published as a range, and we use the middle of it. If the price comes in below that, we split the difference with you 50/50. If it doesn't, we earn nothing on that repair.
                </p>
              </Fee>
              <Fee figure="75%">
                <p>
                  <b>Price guarantee.</b> No repair will cost you more than the point 75% of the way up the published benchmark price for that job in your area.
                </p>
                <p>For a job priced at $882 to $1,826, you never pay more than $1,590.</p>
              </Fee>
            </dl>
          </div>

          <Card className="calc-card border border-solid border-line shadow-xl">
            <h3>See how a repair is priced</h3>
            <p className="text-muted">
              Enter the published benchmark price range for a job and the price paid. The example is the range for replacing a tank water heater.
            </p>
            <div className="calc-inputs grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
              <CalcField
                id="calc-low"
                label="Low end of range"
                value={low}
                onChange={(v) => {
                  setLow(v);
                  update(v, high, paid, false);
                }}
              />
              <CalcField
                id="calc-high"
                label="High end of range"
                value={high}
                onChange={(v) => {
                  setHigh(v);
                  update(low, v, paid, false);
                }}
              />
              <CalcField
                id="calc-paid"
                label="Price paid"
                value={paid}
                onChange={(v) => {
                  setPaid(v);
                  update(low, high, v, false);
                }}
              />
            </div>
            <Slider
              id="calc-slider"
              thumbLabels={["Price paid"]}
              minValue={range.min}
              maxValue={Math.max(range.min, range.max)}
              step={SLIDER_STEP}
              value={slider}
              onChange={(v) => {
                setSlider(v);
                setPaid(String(v));
                update(low, high, String(v), true);
              }}
              onChangeEnd={() => trackOnce("savings_calculator_used")}
              className="orientation-horizontal:w-full"
            />
            <div hidden={!msg}>
              <StatusMessage id="calc-msg" kind="error" compact>
                {msg}
              </StatusMessage>
            </div>
            <div className="scale @container pt-8 pb-1" aria-hidden="true">
              <div className="track relative h-2 rounded-full bg-line">
                <span className="absolute inset-y-0 left-0 w-3/4 rounded-l-full bg-save-wash" />
                <span className="absolute inset-y-0 right-0 left-3/4 rounded-r-full bg-over-wash" />
                <span
                  className="saving absolute inset-y-0 bg-save"
                  id="calc-band"
                  style={{ left: pct + "%", width: Math.max(0, 50 - pct) + "%" }}
                />
                <span className="tick absolute -top-1.5 -bottom-1.5 -ml-px w-0.5 bg-ink" style={{ left: "50%" }} />
                <span
                  className="tick tick-ceil absolute -top-1.5 -bottom-1.5 -ml-px w-0.5 bg-over after:absolute after:top-full after:left-1/2 after:h-0 after:border-l after:border-dashed after:border-over after:content-[''] @max-sm:after:h-9"
                  style={{ left: "75%" }}
                />
                <span
                  className="tick-label absolute top-5 [transform:translateX(-50%)] whitespace-nowrap text-center text-xs leading-snug text-muted"
                  style={{ left: "50%" }}
                >
                  Benchmark
                  <b className="block font-semibold text-ink tabular-nums" id="calc-tick-mid">
                    {fmt(view.mid)}
                  </b>
                </span>
                <span
                  className="tick-label ceil absolute top-5 [transform:translateX(-50%)] whitespace-nowrap text-center text-xs leading-snug text-over @max-sm:top-14"
                  style={{ left: "75%" }}
                >
                  Price guarantee
                  <b className="block font-semibold text-over tabular-nums" id="calc-tick-ceil">
                    {fmt(view.ceil)}
                  </b>
                </span>
                <span
                  className="paid-dot absolute top-1/2 h-4.5 w-4.5 [transform:translate(-50%,-50%)] rounded-full border-4 border-solid border-card bg-ink shadow-[0_0_0_2px_var(--ink)]"
                  id="calc-dot"
                  style={{ left: pct + "%" }}
                />
                <span
                  className="paid-label absolute bottom-5 whitespace-nowrap text-xs font-semibold text-ink tabular-nums"
                  id="calc-dot-label"
                  style={{ left: pct + "%", transform: labelShift }}
                >
                  Paid {fmt(view.paid)}
                </span>
              </div>
              <div className="scale-ends mt-12 flex justify-between text-xs text-muted tabular-nums @max-sm:mt-21">
                <span id="calc-end-low">{fmt(view.low)}</span>
                <span id="calc-end-high">{fmt(view.high)}</span>
              </div>
            </div>
            <dl className="ledger m-0 grid text-sm" aria-live="polite">
              <div className={`${ledgerRow} border-b border-dashed border-line`}>
                <dt className="min-w-0 text-muted">Benchmark: the middle of the range</dt>
                <dd className={ledgerDd} id="calc-mid">{fmt(view.mid)}</dd>
              </div>
              <div className={`${ledgerRow} border-b border-dashed border-line`}>
                <dt className="min-w-0 text-muted">Price guarantee: never above</dt>
                <dd className={ledgerDd} id="calc-ceil">{fmt(view.ceil)}</dd>
              </div>
              <div className={`save-row ${ledgerRow} border-b border-dashed border-line`}>
                <dt className="min-w-0 text-muted">Saving vs. benchmark</dt>
                <dd className={`${ledgerDd} text-save`} id="calc-saved">{view.saved > 0 ? fmt(view.saved) : "None"}</dd>
              </div>
              <div className={`${ledgerRow} border-b border-dashed border-line`}>
                <dt className="min-w-0 text-muted">Our share, 50%</dt>
                <dd className={ledgerDd} id="calc-share">{fmt(view.share)}</dd>
              </div>
              <div className={`total ${ledgerRow} border-t-2 border-solid border-ink pt-2.5`}>
                <dt className="min-w-0 font-semibold text-ink">You keep</dt>
                <dd className={`${ledgerDd} text-lg text-save`} id="calc-keep">{fmt(view.keep)}</dd>
              </div>
            </dl>
            <StatusMessage id="calc-status" kind={view.within ? "success" : "error"} compact className={`pill w-fit ${view.within ? "ok" : "over"}`}>
              {view.within ? "Within the price guarantee" : "Above the price guarantee"}
            </StatusMessage>
            <p className="source text-sm text-muted">
              The example range is from{" "}
              <Link href="https://www.angi.com/articles/how-much-does-water-heater-installation-cost.htm" target="_blank" rel="noopener">
                a published national cost guide for water heater replacement
              </Link>
              , updated October 16, 2026. The price paid is an example.
            </p>
          </Card>
        </div>

        <div className="pricing-more mt-12 grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-6 md:mt-16 md:grid-cols-2 lg:gap-x-18">
          <div className="grid min-w-0 content-start gap-3.5">
            <h3>What we never charge</h3>
            <ul className="ticks never m-0 grid list-none border-b border-solid border-line p-0">
              {[
                "Monthly management fees",
                "Markups on repair bills",
                "Fees taken from vendors",
                "Setup fees",
                "Lease renewal fees",
                "Monthly admin fees",
                "Leasing fees. Our partner realtors find your tenants and bill you directly.",
              ].map((item) => (
                <li
                  key={item}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 border-t border-solid border-line py-4 before:mt-3 before:mr-3 before:h-0 before:w-3 before:border-b-2 before:border-solid before:border-over before:content-['']"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid min-w-0 content-start gap-3.5">
            <h3>A real example</h3>
            <p className="text-muted">
              One owner's manager charged 8% of the rent on paper. With leasing, renewal and admin fees, the total came to 10.7% of the rent collected over almost five years. That owner is Hansen, our founder.
            </p>
          </div>
        </div>

        <div className="faq mt-12 grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-7 border-t border-solid border-line pt-8 md:mt-16 md:grid-cols-2 md:pt-12 lg:gap-x-18">
          {FAQ.map(([q, a]) => (
            <div key={q} className="grid min-w-0 content-start gap-1.5">
              <h3>{q}</h3>
              <p className="text-muted">{a}</p>
            </div>
          ))}
        </div>
      </Wrap>
    </section>
  );
}

const FAQ: [string, string][] = [
  [
    "How can you charge no monthly fee?",
    "We're paid from what we save you on repairs, not from your rent. When a repair costs less than its benchmark price, we keep half the saving. If we don't save you money, we don't earn anything.",
  ],
  [
    "What if a repair costs more than the benchmark?",
    "We earn nothing on it. The price guarantee still applies: no repair costs you more than the point 75% of the way up the published range.",
  ],
  [
    "What counts as a saving?",
    "Only finished repairs. The saving is the benchmark price minus the price you paid. A skipped or delayed repair never counts.",
  ],
  [
    "Which cost guide do you use?",
    "The published benchmark price for that job in your area, from free public cost guides, so you can check any price yourself. Every repair statement names the guide and shows the range.",
  ],
  [
    "Who handles leasing?",
    "We partner with licensed local realtors, who find tenants and bill you directly. A landlord can also use their own agent.",
  ],
  [
    "Where do you work?",
    "New York City, the Tri-State area, Greater Atlanta and Greater Toronto. Coming soon across the U.S. and Canada.",
  ],
];
