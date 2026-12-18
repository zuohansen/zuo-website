import { Wrap } from "../components/Wrap";
import { sectionClass, sectionHeadClass } from "./styles";

const TICKS = [
  "A way to report any problem at any hour, by text, call or photo",
  "An answer right away, and a visit at a time that suits them",
  "The right vendor with the right parts, so the fix works the first time",
  "Upkeep before things break, like servicing the heating before winter",
  "A check-in after every repair to make sure it's fixed",
];

/** For tenants: what a looked-after home means, as a ticked list. */
export default function Tenants() {
  return (
    <section className={sectionClass} id="tenants" aria-labelledby="tenants-title">
      <Wrap className="split grid grid-cols-1 items-start gap-7 md:grid-cols-12 md:gap-12 lg:gap-16">
        <div className={`${sectionHeadClass} md:col-span-5`}>
          <h2 id="tenants-title">Tenants who get answers stay longer</h2>
          <p>Good repairs keep good tenants. Yours get:</p>
        </div>
        <div className="md:col-span-7">
        <ul className="ticks m-0 grid list-none border-b border-line p-0">
          {TICKS.map((t) => (
            <li
              key={t}
              className="flex gap-3 border-t border-line py-4 before:mt-2.5 before:h-1.5 before:w-3 before:flex-none before:-rotate-45 before:border-b-2 before:border-l-2 before:border-save before:content-['']"
            >
              {t}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">
          Renters who are happy with repairs are 81% more likely to say they'll renew (AppFolio renter survey, 2026).
        </p>
        </div>
      </Wrap>
    </section>
  );
}
