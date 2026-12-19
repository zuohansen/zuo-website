import { Wrap } from "../components/Wrap";
import { useMessages } from "../i18n/useMessages";
import { aboutMessages } from "../i18n/messages/home/about";

// The about section: Hansen as a landlord, and what he brings. The words are in app/i18n/messages/home/about.ts.

export default function About() {
  const t = useMessages(aboutMessages);
  return (
    <section className="section py-16 md:py-24 lg:py-28" id="about" aria-labelledby="about-title">
      <Wrap className="about-grid grid grid-cols-[minmax(0,1fr)] items-start gap-10 md:gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-20">
        <div className="about-intro grid min-w-0 gap-5">
          <h2 id="about-title">{t.title}</h2>
          <p className="lede text-xl leading-normal text-muted">{t.lede}</p>
          <div className="story grid max-w-prose gap-4 text-lg">
            <h3 className="mt-2">{t.storyTitle}</h3>
            {t.story.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </div>
        <div>
          <h3>{t.bringTitle}</h3>
          <ul className="bring mx-0 mt-4 mb-0 grid list-none border-b border-solid border-line p-0">
            {t.bring.map(([title, text]) => (
              <li key={title} className="grid gap-1 border-t border-solid border-line py-4">
                <b className="font-semibold">{title}</b>
                <p className="text-base text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </Wrap>
    </section>
  );
}
