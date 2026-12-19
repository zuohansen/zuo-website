import { useEffect, useRef, useState, type ReactNode } from "react";
import { Card } from "../components/Card";
import { StatusMessage } from "../components/StatusMessage";
import { Wrap } from "../components/Wrap";
import { Link } from "../components/kit/Link";
import { Slider } from "../components/kit/Slider";
import { TextField } from "../components/kit/TextField";
import { num, RATES, trackOnce } from "./bottom/shared";
import { useLocale } from "../i18n/locale";
import { useMessages } from "../i18n/useMessages";
import { formatDate, formatPrice } from "../i18n/format";
import { pricingMessages } from "../i18n/messages/home/pricing";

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

/** The day the example range's cost guide was last updated. */
const SOURCE_UPDATED = Date.UTC(2026, 9, 16);

export default function Pricing() {
  const t = useMessages(pricingMessages);
  const locale = useLocale();
  // Money as the page has always shown it ("$1,354", or "$1,354.50" when there are cents), in every language.
  const fmt = (n: number) => formatPrice(Math.round(n * 100) / 100, locale);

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
      setMsg(t.calc.errorRange);
      return;
    }
    if (!(p >= 0)) {
      setMsg(t.calc.errorPaid);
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
            <h2 id="pricing-title">{t.title}</h2>
            <p className="text-xl leading-normal text-muted">
              {t.lede}
            </p>
            <dl className="fees mx-0 mt-2.5 mb-0 grid border-b border-solid border-line">
              <Fee figure="$0">
                <p>
                  <b>{t.monthly.label}</b>
                  {t.monthly.body(
                    <Link key="homeguide" href="https://homeguide.com/costs/property-management-fees" target="_blank" rel="noopener">
                      HomeGuide
                    </Link>,
                  )}
                </p>
                <div className="mini-calc grid gap-2 pt-1.5">
                  <TextField
                    id="rent"
                    type="number"
                    inputMode="decimal"
                    value={rent}
                    onChange={setRent}
                    label={t.monthly.rentLabel}
                    prefix="$"
                    inputProps={{ min: "0", step: "50" }}
                  />
                  <p className="mini-out text-sm [&_strong]:text-ink [&_strong]:tabular-nums" aria-live="polite">
                    {t.monthly.rentOut(
                      <strong key="low" id="rent-low">{fmt(Math.round(rentYear * RATES.typicalLow))}</strong>,
                      <strong key="high" id="rent-high">{fmt(Math.round(rentYear * RATES.typicalHigh))}</strong>,
                      <strong key="zero">$0</strong>,
                    )}
                  </p>
                </div>
              </Fee>
              <Fee figure="50%">
                <p>
                  <b>{t.savings.label}</b>
                  {t.savings.body}
                </p>
              </Fee>
              <Fee figure="75%">
                <p>
                  <b>{t.guarantee.label}</b>
                  {t.guarantee.body}
                </p>
                <p>{t.guarantee.example}</p>
              </Fee>
            </dl>
          </div>

          <Card className="calc-card border border-solid border-line shadow-xl">
            <h3>{t.calc.title}</h3>
            <p className="text-muted">
              {t.calc.intro}
            </p>
            <div className="calc-inputs grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
              <CalcField
                id="calc-low"
                label={t.calc.low}
                value={low}
                onChange={(v) => {
                  setLow(v);
                  update(v, high, paid, false);
                }}
              />
              <CalcField
                id="calc-high"
                label={t.calc.high}
                value={high}
                onChange={(v) => {
                  setHigh(v);
                  update(low, v, paid, false);
                }}
              />
              <CalcField
                id="calc-paid"
                label={t.calc.paid}
                value={paid}
                onChange={(v) => {
                  setPaid(v);
                  update(low, high, v, false);
                }}
              />
            </div>
            <Slider
              id="calc-slider"
              thumbLabels={[t.calc.paid]}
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
                  {t.calc.tickMid}
                  <b className="block font-semibold text-ink tabular-nums" id="calc-tick-mid">
                    {fmt(view.mid)}
                  </b>
                </span>
                <span
                  className="tick-label ceil absolute top-5 [transform:translateX(-50%)] whitespace-nowrap text-center text-xs leading-snug text-over @max-sm:top-14"
                  style={{ left: "75%" }}
                >
                  {t.calc.tickCeil}
                  <b className="block font-semibold text-over tabular-nums" id="calc-tick-ceil">
                    {fmt(view.ceil)}
                  </b>
                </span>
                <span
                  className="paid-dot absolute top-1/2 h-4.5 w-4.5 [transform:translate(-50%,-50%)] rounded-full border-4 border-solid border-card bg-ink ring-2 ring-ink"
                  id="calc-dot"
                  style={{ left: pct + "%" }}
                />
                <span
                  className="paid-label absolute bottom-5 whitespace-nowrap text-xs font-semibold text-ink tabular-nums"
                  id="calc-dot-label"
                  style={{ left: pct + "%", transform: labelShift }}
                >
                  {t.calc.dotLabel(fmt(view.paid))}
                </span>
              </div>
              <div className="scale-ends mt-12 flex justify-between text-xs text-muted tabular-nums @max-sm:mt-21">
                <span id="calc-end-low">{fmt(view.low)}</span>
                <span id="calc-end-high">{fmt(view.high)}</span>
              </div>
            </div>
            <dl className="ledger m-0 grid text-sm" aria-live="polite">
              <div className={`${ledgerRow} border-b border-dashed border-line`}>
                <dt className="min-w-0 text-muted">{t.calc.rowMid}</dt>
                <dd className={ledgerDd} id="calc-mid">{fmt(view.mid)}</dd>
              </div>
              <div className={`${ledgerRow} border-b border-dashed border-line`}>
                <dt className="min-w-0 text-muted">{t.calc.rowCeil}</dt>
                <dd className={ledgerDd} id="calc-ceil">{fmt(view.ceil)}</dd>
              </div>
              <div className={`save-row ${ledgerRow} border-b border-dashed border-line`}>
                <dt className="min-w-0 text-muted">{t.calc.rowSaved}</dt>
                <dd className={`${ledgerDd} text-save`} id="calc-saved">{view.saved > 0 ? fmt(view.saved) : t.calc.none}</dd>
              </div>
              <div className={`${ledgerRow} border-b border-dashed border-line`}>
                <dt className="min-w-0 text-muted">{t.calc.rowShare}</dt>
                <dd className={ledgerDd} id="calc-share">{fmt(view.share)}</dd>
              </div>
              <div className={`total ${ledgerRow} border-t-2 border-solid border-ink pt-2.5`}>
                <dt className="min-w-0 font-semibold text-ink">{t.calc.rowKeep}</dt>
                <dd className={`${ledgerDd} text-lg text-save`} id="calc-keep">{fmt(view.keep)}</dd>
              </div>
            </dl>
            <StatusMessage id="calc-status" kind={view.within ? "success" : "error"} compact className={`pill w-fit ${view.within ? "ok" : "over"}`}>
              {view.within ? t.calc.within : t.calc.above}
            </StatusMessage>
            <p className="source text-sm text-muted">
              {t.calc.source(
                <Link key="guide" href="https://www.angi.com/articles/how-much-does-water-heater-installation-cost.htm" target="_blank" rel="noopener">
                  {t.calc.sourceLink}
                </Link>,
                formatDate(SOURCE_UPDATED, locale, { dateStyle: "long", timeZone: "UTC" }),
              )}
            </p>
          </Card>
        </div>

        <div className="pricing-more mt-12 grid grid-cols-[minmax(0,1fr)] md:mt-16">
          <div className="grid min-w-0 content-start gap-3.5">
            <h3>{t.never.title}</h3>
            <ul className="ticks never m-0 grid list-none border-b border-solid border-line p-0">
              {t.never.items.map((item) => (
                <li
                  key={item}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 border-t border-solid border-line py-4 before:mt-3 before:mr-3 before:h-0 before:w-3 before:border-b-2 before:border-solid before:border-over before:content-['']"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="faq mt-12 grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-7 border-t border-solid border-line pt-8 md:mt-16 md:grid-cols-2 md:pt-12 lg:gap-x-18">
          {t.faq.map(([q, a]) => (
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
