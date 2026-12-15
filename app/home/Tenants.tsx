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
      <Wrap className="split grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start gap-[clamp(28px,5vw,80px)] max-[821px]:grid-cols-[minmax(0,1fr)]">
        <div className={sectionHeadClass}>
          <h2 id="tenants-title">A home that's looked after</h2>
          <p>Good repairs are part of being a good landlord. Your tenants get:</p>
        </div>
        <ul className="ticks m-0 grid list-none border-b border-line p-0">
          {TICKS.map((t) => (
            <li
              key={t}
              className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-[10px] border-t border-line py-[15px] before:mt-[0.5em] before:h-[6px] before:w-[11px] before:border-b-2 before:border-l-2 before:border-save before:content-[''] before:[transform:rotate(-45deg)]"
            >
              {t}
            </li>
          ))}
        </ul>
      </Wrap>
    </section>
  );
}
