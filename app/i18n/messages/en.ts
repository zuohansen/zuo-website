// The English words of the site's shared chrome: the headers, the footer, the language switch and the page-not-found
// page. English is the source of truth: zh.ts and es.ts are typed with the same shape (see index.ts), so a key
// missing from either one fails `npm run typecheck`. Group keys by area. A string with a name in it is a function
// (greeting: (first: string) => `Thanks, ${first}.`), so each language can put the name where its grammar wants it.
// Names that are never translated (the business, Stripe, Zelle…) are listed in ../keep-english.ts.
//
// This file imports nothing at run time, so scripts/check-i18n.mjs can read it with plain Node.

export const en = {
  common: {
    homeLink: "Go to the home page",
  },

  header: {
    homeLabel: "Prospect Horizon Properties home",
    backToTopLabel: "Prospect Horizon Properties, back to top",
    sectionsLabel: "Sections",
    sections: {
      problems: "What we fix",
      how: "How it works",
      pricing: "Pricing",
      about: "About",
    },
    signIn: "Sign in",
    ownerSignIn: "Owner sign-in",
    tenantSignIn: "Tenant sign-in",
    forVendors: "For vendors",
    getStarted: "Get started",
    menu: "Menu",
  },

  footer: {
    navLabel: "Footer",
    pitch:
      "Property management with no monthly fee. Available in New York City, the Tri-State area, Greater Atlanta and Greater Toronto. Coming soon across the U.S. and Canada.",
    links: {
      problems: "What we fix",
      how: "How it works",
      pricing: "Pricing",
      about: "About",
      contact: "Contact",
      vendors: "For vendors",
      home: "Home",
    },
    copyright: "© 2026 Prospect Horizon Properties.",
    analytics: "We use analytics cookies to see how visitors use this page, so we can improve it.",
  },

  language: {
    /** The group in the phone menu, the menu's own label, and the footer's row of choices. */
    label: "Language",
    /** The header trigger's spoken name, which must contain its visible label: "Language: EN (English)". */
    current: (short: string, name: string) => `Language: ${short} (${name})`,
  },

  notFound: {
    title: "Page not found · Prospect Horizon Properties",
    heading: "We can't find that page",
  },

  error: {
    heading: "Something went wrong",
  },

  seo: {
    shareDescription: "No monthly fee. No markups. We get paid only when we save you money.",
    shareImageAlt: "A street of small rentals at night, with the words: Prospect Horizon Properties",
    /** The home page's title (the same as the page's own <title>). The vendor and portal pages are English only, so
     *  their link previews are in app/lib/seo.ts. What people search for comes first, then the name: search results
     *  show about 60 characters. */
    pages: {
      "/": { title: "Property management with no monthly fee · Prospect Horizon Properties" },
    },
  },
};

/** The shape every language must have. zh.ts and es.ts are typed with it. */
export type Messages = typeof en;
