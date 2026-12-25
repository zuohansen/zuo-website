// Link previews (the card a chat app or social site shows when someone pastes a link) for the public pages, from one
// map. app/root.tsx renders these tags in <head> by path. A page that isn't in the map gets no preview: the private
// pages (/vendors/account, /vendors/continue, /visits/confirm, /account/action, /reference, /tenants/invite) and the
// page-not-found page.
//
// Only the home page is translated: its preview words come from the messages (app/i18n/messages, `seo`), so /zh and
// /es have their own. The vendor and portal pages are English only; their previews are the map below.
//
// The picture is public/og/prospect-horizon.png, with the headline in English; /zh and /es get their own,
// prospect-horizon-zh.png and prospect-horizon-es.png. All three are made by `node app/lib/share-image.mjs`.
import { localeFromPath, localizedPath, stripLocale, type Locale } from "../i18n/locale";
import { LOCALIZED_PAGES } from "../i18n/pages";
import { getMessages } from "../i18n/messages";

export const SITE_URL = "https://prospecthorizon.properties";
export const SHARE_IMAGE = `${SITE_URL}/og/prospect-horizon.png`;

/** The home page's picture in each language: the same night street, with the headline in that language. The English-
 *  only pages always use the English one. */
export const SHARE_IMAGES: Record<Locale, string> = {
  en: SHARE_IMAGE,
  zh: `${SITE_URL}/og/prospect-horizon-zh.png`,
  es: `${SITE_URL}/og/prospect-horizon-es.png`,
};

/** The home page's description for search, in each language (its <meta name="description">, set by the route). Search
 *  results show about 160 characters, so the English one stays under that. */
const HOME_DESCRIPTION: Record<Locale, string> = {
  en: "No monthly fee and no repair markups. We get paid only when a repair comes in under its benchmark price. In New York City, the Tri-State area, Atlanta and Toronto.",
  zh: "不收月费的物业管理。只有帮您在维修上省了钱，我们才赚钱。现已覆盖纽约市、纽约三州地区、大亚特兰大地区和大多伦多地区。",
  es: "Administración de propiedades sin cuota mensual. Solo cobramos cuando te ahorramos dinero en una reparación. Disponible en la ciudad de Nueva York, el área triestatal, el área de Atlanta y el área de Toronto.",
};

/** The home page's <title>, description and canonical address in one language, for app/routes/home.tsx's `meta`. */
export function homeMeta(locale: Locale) {
  return {
    title: getMessages(locale).seo.pages["/"].title,
    description: HOME_DESCRIPTION[locale],
    canonical: SITE_URL + localizedPath("/", locale),
  };
}

/** The English words of the preview: today's home page headline and the picture's description. */
export const SHARE_DESCRIPTION = getMessages("en").seo.shareDescription;
export const SHARE_IMAGE_ALT = getMessages("en").seo.shareImageAlt;

type Preview = {
  /** Same as the page's own <title>; test/share.test.js checks they match. */
  title: string;
  /** The description for search, for a page whose route doesn't export one. */
  searchDescription?: string;
};

// The English-only pages' previews. They stay English in every language because the pages do.
const ENGLISH_PREVIEWS: Record<string, Preview> = {
  "/vendors": { title: "Send your times for an on-site visit · Prospect Horizon Properties" },
  "/vendors/sign-in": {
    title: "Sign in to your vendor page · Prospect Horizon Properties",
    searchDescription:
      "Vendors: sign in to your Prospect Horizon Properties vendor page. Enter the email you used when you sent your times, and we'll email you a link that signs you in.",
  },
  "/owners": {
    title: "Owner sign-in · Prospect Horizon Properties",
    searchDescription: "Owner sign-in for Prospect Horizon Properties. See your leases, your tenants and the rent, all in one place.",
  },
  "/tenants": {
    title: "Tenant sign-in · Prospect Horizon Properties",
    searchDescription: "Tenant sign-in for Prospect Horizon Properties. See your lease and the rent due, and pay your rent.",
  },
};

/** The preview tags for a path, or null when the page has none. `translated` is true for a page that exists in every
 *  language (only the home page). */
export function previewFor(pathname: string) {
  const locale = localeFromPath(pathname);
  const english = stripLocale(pathname);
  const path = english.length > 1 ? english.replace(/\/+$/, "") : english;
  const translated = (LOCALIZED_PAGES as readonly string[]).includes(path);
  const seo = getMessages(locale).seo;
  const preview: Preview | undefined = translated
    ? (seo.pages as Record<string, Preview>)[path]
    : locale === "en" ? ENGLISH_PREVIEWS[path] : undefined;
  if (!preview) return null;
  return {
    path,
    locale,
    translated,
    title: preview.title,
    searchDescription: preview.searchDescription,
    description: seo.shareDescription,
    image: translated ? SHARE_IMAGES[locale] : SHARE_IMAGE,
    imageAlt: seo.shareImageAlt,
    url: SITE_URL + localizedPath(path, locale),
  };
}
