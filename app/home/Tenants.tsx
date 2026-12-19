import { Wrap } from "../components/Wrap";
import { useMessages } from "../i18n/useMessages";
import { tenantsMessages } from "../i18n/messages/home/tenants";
import { sectionClass, sectionHeadClass } from "./styles";

/** For tenants: what a looked-after home means, as a ticked list. */
export default function Tenants() {
  const t = useMessages(tenantsMessages);
  return (
    <section className={sectionClass} id="tenants" aria-labelledby="tenants-title">
      <Wrap className="split grid grid-cols-1 items-start gap-7 md:grid-cols-12 md:gap-12 lg:gap-16">
        <div className={`${sectionHeadClass} md:col-span-5`}>
          <h2 id="tenants-title">{t.title}</h2>
          <p>{t.lead}</p>
        </div>
        <div className="md:col-span-7">
        <ul className="ticks m-0 grid list-none border-b border-line p-0">
          {t.ticks.map((tick) => (
            <li
              key={tick}
              className="flex gap-3 border-t border-line py-4 before:mt-2.5 before:h-1.5 before:w-3 before:flex-none before:-rotate-45 before:border-b-2 before:border-l-2 before:border-save before:content-['']"
            >
              {tick}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">
          {t.source}
        </p>
        </div>
      </Wrap>
    </section>
  );
}
