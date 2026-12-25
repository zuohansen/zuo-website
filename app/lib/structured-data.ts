// The home page's structured data: the facts on the page, written so search engines and AI answer engines (Google,
// Bing, ChatGPT, Perplexity, Claude) can read them without guessing. app/routes/home.tsx puts it in each language's
// home page (/, /zh, /es) as one <script type="application/ld+json">. Check it at
// https://search.google.com/test/rich-results or https://validator.schema.org.
//
// Everything here must also be on the page: search engines ignore (or penalise) structured data that says something
// the visitor can't see. So every sentence comes from the page's own words, in its language (app/i18n/messages):
// the headline, the FAQ, the pricing summary, the About introduction and the page's description. Only names,
// addresses, the phone number and the place names are the same in every language. Add no English sentence here:
// it would show English on the Chinese and Spanish pages, outside the translation checks. test/seo.test.js checks the
// data against each built page.

import { HTML_LANG, LOCALES, type Locale } from "../i18n/locale";
import { aboutMessages } from "../i18n/messages/home/about";
import { heroMessages } from "../i18n/messages/home/hero";
import { pricingMessages } from "../i18n/messages/home/pricing";
import { PHONE_HREF } from "../home/bottom/shared";
import { SHARE_IMAGES, SITE_URL, homeMeta } from "./seo";

const NAME = "Prospect Horizon Properties";
const HOME = `${SITE_URL}/`;
// The business, its founder and its service are the same things in every language, so they keep one id.
const id = (name: string) => `${HOME}#${name}`;

/** Where we work, as the hero, the footer and the FAQ say it. Place names, the same in every language. */
export const AREAS_SERVED = [
  { "@type": "City", name: "New York City" },
  { "@type": "Place", name: "New York Tri-State area" },
  { "@type": "Place", name: "Greater Atlanta" },
  { "@type": "Place", name: "Greater Toronto Area" },
];

/** "Property management with no monthly fee" in the page's language: its title without the business name. */
function serviceName(title: string) {
  return title.replace(NAME, "").replace(/^\s*·\s*|\s*·\s*$/g, "").trim() || NAME;
}

export function homeStructuredData(locale: Locale) {
  const { title, description, canonical } = homeMeta(locale);
  const hero = heroMessages[locale];
  const pricing = pricingMessages[locale];
  const about = aboutMessages[locale];
  const telephone = PHONE_HREF.replace(/^(sms|tel):/, "");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": id("website"),
        url: HOME,
        name: NAME,
        alternateName: "Prospect Horizon",
        inLanguage: LOCALES.map((l) => HTML_LANG[l]),
        publisher: { "@id": id("organization") },
      },
      {
        "@type": "Organization",
        "@id": id("organization"),
        name: NAME,
        // The business was called Zuo Property Management until 2026-12-10. Naming it here tells search and AI
        // engines the two are the same business, so what they knew about the old name carries over.
        alternateName: ["Prospect Horizon", "Zuo Property Management"],
        url: HOME,
        logo: { "@type": "ImageObject", url: `${SITE_URL}/apple-touch-icon.png`, width: 180, height: 180 },
        image: SHARE_IMAGES[locale],
        slogan: hero.headline,
        description,
        founder: { "@id": id("founder") },
        areaServed: AREAS_SERVED,
        telephone,
        contactPoint: { "@type": "ContactPoint", telephone, contactType: "sales", areaServed: ["US", "CA"] },
      },
      {
        "@type": "Person",
        "@id": id("founder"),
        name: "Hansen Zuo",
        description: about.lede,
        worksFor: { "@id": id("organization") },
      },
      {
        "@type": "Service",
        "@id": id("service"),
        name: serviceName(title),
        description: pricing.lede,
        provider: { "@id": id("organization") },
        areaServed: AREAS_SERVED,
      },
      {
        "@type": "FAQPage",
        "@id": `${canonical}#faq`,
        url: canonical,
        inLanguage: HTML_LANG[locale],
        isPartOf: { "@id": id("website") },
        about: { "@id": id("service") },
        mainEntity: pricing.faq.map(([question, answer]) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
    ],
  };
}
