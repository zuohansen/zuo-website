// The home page's structured data: the facts on the page, written so search engines and AI answer engines (Google,
// Bing, ChatGPT, Perplexity, Claude) can read them without guessing. app/routes/home.tsx puts it in the page as one
// <script type="application/ld+json">. Check it at https://search.google.com/test/rich-results or
// https://validator.schema.org.
//
// Everything here must also be on the page itself: search engines ignore (or penalise) structured data that says
// something the visitor can't see. The FAQ and the phone number come from the same constants the page shows;
// test/seo.test.js checks the rest (the areas we serve, the headline) against the built page.

import { FAQ } from "../home/faq";
import { PHONE_HREF } from "../home/bottom/shared";
import { SHARE_DESCRIPTION, SHARE_IMAGE, SITE_URL } from "./seo";

const NAME = "Prospect Horizon Properties";
const HOME = `${SITE_URL}/`;
const id = (name: string) => `${HOME}#${name}`;

/** Where we work, as the hero, the footer and the FAQ say it. */
export const AREAS_SERVED = [
  { "@type": "City", name: "New York City" },
  { "@type": "Place", name: "New York Tri-State area" },
  { "@type": "Place", name: "Greater Atlanta" },
  { "@type": "Place", name: "Greater Toronto Area" },
];

export function homeStructuredData() {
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
        inLanguage: "en",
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
        image: SHARE_IMAGE,
        slogan: SHARE_DESCRIPTION,
        description:
          "Property management with no monthly fee and no markups on repairs. We get paid only when a repair comes in under its benchmark price, and we split that saving with the owner 50/50.",
        founder: { "@id": id("founder") },
        areaServed: AREAS_SERVED,
        telephone,
        contactPoint: {
          "@type": "ContactPoint",
          telephone,
          contactType: "sales",
          areaServed: ["US", "CA"],
          availableLanguage: "English",
        },
      },
      {
        "@type": "Person",
        "@id": id("founder"),
        name: "Hansen Zuo",
        jobTitle: "Founder",
        worksFor: { "@id": id("organization") },
        description:
          "A remote landlord since 2017, with rental homes in Toronto and Atlanta. Built AI agents for investigative workflows at Meta and tools for homeowners at Realtor.com.",
      },
      {
        "@type": "Service",
        "@id": id("service"),
        name: "Property management with no monthly fee",
        serviceType: "Property management",
        provider: { "@id": id("organization") },
        areaServed: AREAS_SERVED,
        audience: { "@type": "Audience", audienceType: "Landlords and owners of rental homes" },
        description:
          "Repairs and maintenance for rental homes. Tenants report problems at any hour by text, call or photo. We get 3 to 5 itemized quotes, check each against the published benchmark price, and the owner approves by text or in the owner portal.",
        offers: {
          "@type": "Offer",
          name: "No monthly fee. No markups.",
          description:
            "No monthly management fee, no markups on repair bills, and no setup, renewal, admin or leasing fees. When a repair costs less than its benchmark price, we keep half of the saving. If we don't save the owner money, we don't earn anything.",
        },
      },
      {
        "@type": "FAQPage",
        "@id": id("faq"),
        url: HOME,
        isPartOf: { "@id": id("website") },
        about: { "@id": id("service") },
        mainEntity: FAQ.map(([question, answer]) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
    ],
  };
}
