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

// Below 760px the table becomes stacked cards: each cell shows its column name (data-label) above it.
const cell =
  "pt-[24px] pr-[24px] pb-[24px] pl-0 border-b border-line text-left align-top max-[761px]:block max-[761px]:w-auto max-[761px]:p-0 max-[761px]:border-0";
const td = `${cell} max-[761px]:mt-[12px] max-[761px]:before:block max-[761px]:before:mb-[2px] max-[761px]:before:text-[0.82rem] max-[761px]:before:font-[650] max-[761px]:before:text-muted max-[761px]:before:content-[attr(data-label)]`;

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
        <table className="fix-table mt-[clamp(32px,4vw,56px)] w-full border-collapse max-[761px]:block max-[761px]:w-auto">
          <thead className="max-[761px]:absolute max-[761px]:h-px max-[761px]:w-px max-[761px]:overflow-hidden max-[761px]:[clip:rect(0_0_0_0)]">
            <tr className="max-[761px]:block">
              {["The problem", SEEN, DOES].map((h) => (
                <th
                  key={h}
                  scope="col"
                  className="border-b-2 border-ink pt-0 pr-[24px] pb-[14px] pl-0 text-left text-[0.9rem] font-[650] text-muted max-[761px]:block"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-[761px]:block max-[761px]:w-auto">
            {ROWS.map((r) => (
              <tr key={r.problem} className="max-[761px]:block max-[761px]:w-auto max-[761px]:border-b max-[761px]:border-line max-[761px]:py-[22px]">
                <th
                  scope="row"
                  className={`${cell} w-[28%] font-serif text-[1.4rem] leading-[1.25] font-semibold`}
                >
                  {r.problem}
                </th>
                <td className={`seen ${td} w-[34%] text-[0.97rem] text-muted`} data-label={SEEN}>
                  {r.seen}
                </td>
                <td className={`${td} w-[38%]`} data-label={DOES}>
                  {r.does}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="leave mt-[40px] grid max-w-[46rem] gap-[8px]">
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
