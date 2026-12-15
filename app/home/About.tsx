import { Wrap } from "../components/Wrap";

// The about section: Hansen as a landlord, and what he brings.

const BRING: [string, string][] = [
  [
    "AI agents for complex investigations",
    "At Meta, I built AI agents for complex investigative workflows. They cut review volume by 60% and the time to a decision from 23 hours to 2 hours.",
  ],
  [
    "Delightful experiences for homeowners",
    "At Realtor.com, I built delightful experiences for homeowners, such as a feature that shows homeowners how much their home is worth without listing it.",
  ],
  [
    "A remote landlord since 2017",
    "I've been a remote landlord since 2017, managing properties in Toronto and Atlanta from New York.",
  ],
];

export default function About() {
  return (
    <section className="section py-[clamp(64px,9vw,120px)]" id="about" aria-labelledby="about-title">
      <Wrap className="about-grid grid grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] items-start gap-[clamp(36px,5vw,80px)] max-[901px]:grid-cols-[minmax(0,1fr)]">
        <div className="about-intro grid min-w-0 gap-[22px]">
          <h2 id="about-title">Run by a landlord who builds AI systems</h2>
          <p className="lede text-t1 leading-[1.5] text-muted">
            Prospect Horizon Properties is run by me, Hansen Zuo. I own rental homes in Toronto and Atlanta and manage them from New York. I've spent my career building software that makes fast, careful decisions at scale.
          </p>
          <div className="story grid max-w-[62ch] gap-[16px] text-[1.08rem]">
            <h3 className="mt-[8px]">I'm a landlord too</h3>
            <p>I've used property managers for my rentals since 2017. They kept problems away from me, and I valued that.</p>
            <p>
              Repairs were the problem. Quotes were passed along with little checking. Three vendors got three-quarters of my repair spending. When a tenant moved out, the house sat empty for 40 days. Once every fee was added up, I paid almost 11% of the rent. The agreement said 8%.
            </p>
            <p>
              I started Prospect Horizon Properties to run repairs the way I want them run for my own home: every quote checked, every dollar shown, no markup on any bill, and no fee for the months when nothing needs doing.
            </p>
          </div>
        </div>
        <div>
          <h3>What I bring</h3>
          <ul className="bring mx-0 mt-[16px] mb-0 grid list-none border-b border-solid border-line p-0">
            {BRING.map(([title, text]) => (
              <li key={title} className="grid gap-[4px] border-t border-solid border-line py-[16px]">
                <b className="font-[650]">{title}</b>
                <p className="text-[0.98rem] text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </Wrap>
    </section>
  );
}
