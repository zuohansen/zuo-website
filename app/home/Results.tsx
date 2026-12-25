import type { CSSProperties, ReactNode } from "react";
import { Card } from "../components/Card";
import { Wrap } from "../components/Wrap";
import { useMessages } from "../i18n/useMessages";
import { resultsMessages } from "../i18n/messages/home/results";
import { sectionClass, sectionHeadClass } from "./styles";

// The small product views on each card (decorative: the card's text says the same).
const demo =
  "demo grid min-h-44 content-center gap-2 rounded-lg bg-tint p-4 text-sm leading-snug";
const demoHead =
  "demo-head flex justify-between gap-3 text-xs font-semibold text-muted [&>span:last-child]:flex-none [&>span:last-child]:whitespace-nowrap";
const bubble = "b max-w-5/6 px-2.5 py-2";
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
  const t = useMessages(resultsMessages);
  return (
    <section className={`${sectionClass} tint bg-tint`} id="results" aria-labelledby="results-title">
      <Wrap>
        <div className={sectionHeadClass}>
          <h2 id="results-title">{t.title}</h2>
        </div>
        <div className="outcomes mt-8 grid grid-cols-1 gap-5 md:mt-12 md:grid-cols-2">
          <Outcome
            view={
              <>
                <div className={demoHead}>
                  <span>{t.quotes.job}</span>
                  <span>{t.quotes.benchmark}</span>
                </div>
                <QuoteRow letter="A" w="28%" price="$1,150" best />
                <QuoteRow letter="B" w="46%" price="$1,320" />
                <QuoteRow letter="C" w="63%" price="$1,480" />
              </>
            }
            title={t.quotes.title}
            text={t.quotes.text}
            metric={t.quotes.metric}
            metricText={t.quotes.metricText}
          />
          <Outcome
            view={
              <>
                <div className={demoHead}>
                  <span>{t.approve.head}</span>
                  <span>{t.approve.time}</span>
                </div>
                <p className={theirs}>{t.approve.message}</p>
                <p className={mine}>{t.approve.reply}</p>
                <p className="demo-note justify-self-center text-xs text-muted">
                  {t.approve.note}
                </p>
              </>
            }
            title={t.approve.title}
            text={t.approve.text}
            metric={t.approve.metric}
            metricText={t.approve.metricText}
          />
          <Outcome
            view={
              <>
                <div className={demoHead}>
                  <span>{t.answers.head}</span>
                  <span>{t.answers.time}</span>
                </div>
                <p className={theirs}>{t.answers.tenant}</p>
                <p className={mine}>{t.answers.reply}</p>
                <p className={theirs}>{t.answers.tenantDone}</p>
              </>
            }
            title={t.answers.title}
            text={t.answers.text}
            metric={t.answers.metric}
            metricText={t.answers.metricText}
          />
          <Outcome
            view={
              <>
                <div className={demoHead}>
                  <span>{t.split.head}</span>
                  <span>{t.split.job}</span>
                </div>
                <dl className="mini-ledger m-0 grid">
                  <LedgerRow term={t.split.benchmark} value="$1,354" />
                  <LedgerRow term={t.split.paid} value="$1,150" />
                  <LedgerRow term={t.split.saving} value="$204" />
                  <LedgerRow term={t.split.share} value="$102" />
                  <LedgerRow term={t.split.keep} value="$102" keep />
                </dl>
              </>
            }
            title={t.split.title}
            text={t.split.text}
            metric={t.split.metric}
            metricText={t.split.metricText}
          />
        </div>
        <p className="terms-note mt-5 text-sm text-muted">
          {t.note}
        </p>
      </Wrap>
    </section>
  );
}
