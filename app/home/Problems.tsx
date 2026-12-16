import { Wrap } from "../components/Wrap";
import { sectionClass, sectionHeadClass } from "./styles";

const SEEN = "At our founder's rental";
const DOES = "What Prospect Horizon Properties does";

const ROWS = [
  {
    problem: "You pay every month, even when nothing happens",
    seen: "The agreement said 8%. Once every fee was added up, he paid almost 11% of the rent.",
    does: "No monthly fee. We're paid only from half of what we save you on a repair. There are no other fees.",
  },
  {
    problem: "Your manager earns more when repairs cost more",
    seen: "His manager kept up to 7% of every outside vendor's bill.",
    does: "We never mark up a bill or take a fee from a vendor. We earn only when a repair costs less than the published benchmark price for that job in your area.",
  },
  {
    problem: "Quotes are passed along with little vetting by humans",
    seen: 'His manager overcharged him by 78% by not shopping around. Its "best price" to clean his gutters was $375. Prospect Horizon Properties found a cleaner for $100, and he vetted it.',
    does: "Jobs above an amount you set get 3 competitive quotes. Each one is checked against the published benchmark price for that job in your area. Hansen checks every recommendation.",
  },
  {
    problem: "Repairs drag on",
    seen: "A repair took a median of 15 days to finish after he approved it. When a tenant moved out, the house sat empty for 40 days.",
    does: "We answer tenants at any hour, book the vendor around their schedule, and send updates until the job is done.",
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
          <h2 id="problems-title">What owners put up with, and what we do instead</h2>
          <p>
            Our founder has used property managers for his own rentals since 2017. This is what he saw, and what
            Prospect Horizon Properties does about it.
          </p>
        </div>
        <table className="fix-table mt-8 block w-auto border-collapse md:mt-12 md:table md:w-full">
          <thead className="sr-only md:not-sr-only md:table-header-group">
            <tr className="block md:table-row">
              {["The problem", SEEN, DOES].map((h) => (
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
                  className={`${cell} font-serif text-2xl leading-tight font-semibold md:w-3/10`}
                >
                  {r.problem}
                </th>
                <td className={`seen ${td} text-base text-muted md:w-1/3`} data-label={SEEN}>
                  {r.seen}
                </td>
                <td className={`${td}`} data-label={DOES}>
                  {r.does}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="leave mt-10 grid max-w-2xl gap-2">
          <h3>Our partners</h3>
          <p className="text-muted">
            Leasing. We partner with licensed local realtors, who find your tenants and bill you directly. A landlord
            can also use their own agent. We also keep no in-house repair crew, and we never take a fee from a vendor.
          </p>
        </div>
      </Wrap>
    </section>
  );
}
