import { Wrap } from "../components/Wrap";
import { sectionClass, sectionHeadClass } from "./styles";

const PROBLEM = "The problem";
const SEEN = "What landlords see";
const DOES = "What we do instead";

const ROWS = [
  {
    problem: "Repair bills padded 10% to 20%",
    seen: "Many managers add 10% to 20% to every repair bill, then won't show you the vendor's invoice.",
    lead: "No markups. Ever.",
    does: "We never add to a bill, take a fee from a vendor or send our own crew. You get the vendor's own invoice, with before and after photos.",
  },
  {
    problem: "Quotes nobody checks. Spending nobody asked you about.",
    seen: "A $375 gutter cleaning that a local cleaner does for $100. A repair approved before you heard about it.",
    lead: "Every quote itemized, checked and traced. You decide.",
    does: "Above the amount you set, we get 3 to 5 itemized quotes and check each one against the benchmark price: the published price range for that job in your area. Hansen recommends one, and you approve by text or in your owner portal. Every dollar is traced from quote to invoice to your statement.",
  },
  {
    problem: "Calls that go unanswered",
    seen: "No reply for days. A typical repair takes about two weeks to finish. When a tenant moves out, the home can sit empty for 40 days.",
    lead: "Answers at any hour.",
    does: "Your tenant gets an answer in minutes, day or night. Emergencies go straight to Hansen. You get updates until the job is done, and move-out repairs run the same way, so the home is ready to rent.",
  },
  {
    problem: "8% on paper, 11% in practice",
    seen: "The agreement says 8%. Add the leasing, renewal and admin fees, and you pay closer to 11%. Every month, even when nothing happens.",
    lead: "No fee creep.",
    does: "No monthly fee, and no other fees. We keep half of what we save you on a repair. If we don't save you money, we don't earn.",
  },
];

// Below 768px the table becomes stacked cards: each cell shows its column name (data-label) above it.
const cell =
  "block p-0 text-left align-top md:table-cell md:border-b md:border-line md:py-6 md:pr-6 md:pl-0";
const td = `${cell} mt-3 before:mb-0.5 before:block before:text-sm before:font-semibold before:text-muted before:content-[attr(data-label)] md:mt-0 md:before:hidden`;

/** What we fix: one row per problem, what our founder saw, and what Prospect Horizon Properties does. */
export default function Problems() {
  return (
    <section className={`${sectionClass} tint bg-tint`} id="problems" aria-labelledby="problems-title">
      <Wrap>
        <div className={sectionHeadClass}>
          <h2 id="problems-title">Four things no landlord should put up with</h2>
          <p>
            Landlords say the same things about their managers, again and again. Here's what they put up with, and what we
            do instead.
          </p>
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
            {ROWS.map((r) => (
              <tr key={r.problem} className="block border-b border-line py-5 md:table-row md:border-b-0 md:py-0">
                <th
                  scope="row"
                  className={`${cell} font-serif text-2xl leading-tight font-semibold text-balance md:w-3/10`}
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
          Sources: NARPM, the managers' trade association, via Tellus (fees); BiggerPockets and iPropertyManagement
          (markups); Hemlane (repair times); Lula and Landlord Studio (empty homes).
        </p>
        <div className="leave mt-10 grid max-w-2xl gap-2">
          <h3>Our partners</h3>
          <p className="text-muted">
            Licensed local realtors find your tenants and bill you directly, or you can use your own agent.
          </p>
        </div>
      </Wrap>
    </section>
  );
}
