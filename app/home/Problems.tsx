import { Wrap } from "../components/Wrap";
import { sectionClass, sectionHeadClass } from "./styles";
import { useMessages } from "../i18n/useMessages";
import { useLocale } from "../i18n/locale";
import { problemsMessages } from "../i18n/messages/home/problems";


// Below 768px the table becomes stacked cards: each cell shows its column name (data-label) above it.
const cell =
  "block p-0 text-left align-top md:table-cell md:border-b md:border-line md:py-6 md:pr-6 md:pl-0";
const td = `${cell} mt-3 before:mb-0.5 before:block before:text-sm before:font-semibold before:text-muted before:content-[attr(data-label)] md:mt-0 md:before:hidden`;

/** What we fix: one row per problem, what our founder saw, and what Prospect Horizon Properties does. */
export default function Problems() {
  const t = useMessages(problemsMessages);
  const { problem: PROBLEM, seen: SEEN, does: DOES } = t.head;
  // Chinese breaks between any two characters; keep-all makes a row heading break only after its commas.
  const keepPhrases = useLocale() === "zh" ? " break-keep" : "";
  return (
    <section className={`${sectionClass} tint bg-tint`} id="problems" aria-labelledby="problems-title">
      <Wrap>
        <div className={sectionHeadClass}>
          <h2 id="problems-title">{t.title}</h2>
          <p>{t.intro}</p>
        </div>
        <table className="fix-table mt-8 block w-auto border-collapse md:mt-12 md:table md:w-full">
          <thead className="sr-only md:not-sr-only md:table-header-group">
            <tr className="block md:table-row">
              {[PROBLEM, SEEN, DOES].map((h) => (
                <th
                  key={h}
                  scope="col"
                  className="block border-b-2 border-ink pt-0 pr-6 pb-3.5 pl-0 text-left text-sm font-semibold text-muted md:table-cell"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="block md:table-row-group">
            {t.rows.map((r) => (
              <tr key={r.problem} className="block border-b border-line py-5 md:table-row md:border-b-0 md:py-0">
                <th
                  scope="row"
                  className={`${cell} font-serif text-2xl leading-tight font-semibold text-balance md:w-3/10` + keepPhrases}
                >
                  {r.problem}
                </th>
                <td className={`seen ${td} text-base text-muted md:w-1/3`} data-label={SEEN}>
                  {r.seen}
                </td>
                <td className={`${td}`} data-label={DOES}>
                  <strong>{r.lead}</strong> {r.does}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-sm text-muted">
          {t.sources}
        </p>
        <div className="leave mt-10 grid max-w-2xl gap-2">
          <h3>{t.partnersTitle}</h3>
          <p className="text-muted">
            {t.partnersText}
          </p>
        </div>
      </Wrap>
    </section>
  );
}
