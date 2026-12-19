// Which language a page is in, read from its address: /zh/… is Chinese, /es/… is Spanish, anything else is English.
// Pure functions first (the Worker and the build use the same rules), then the one React hook.
import { useLocation } from "react-router";
import { LOCALIZED_PAGES, PREFIXED_LOCALES } from "./pages";

export const LOCALES = ["en", "zh", "es"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** The value of <html lang>. */
export const HTML_LANG: Record<Locale, string> = { en: "en", zh: "zh-Hans", es: "es-MX" };
/** The value of hreflang in <link rel="alternate">. */
export const HREFLANG: Record<Locale, string> = { en: "en", zh: "zh-Hans", es: "es" };
/** The value of og:locale. */
export const OG_LOCALE: Record<Locale, string> = { en: "en_US", zh: "zh_CN", es: "es_MX" };
/** The name of the choice, in its own language (for the language menu), and its short label in the header. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", zh: "中文", es: "Español" };
export const LOCALE_SHORT: Record<Locale, string> = { en: "EN", zh: "中文", es: "ES" };

/** The cookie that remembers a visitor's choice. */
export const LANG_COOKIE = "ph_lang";

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);

/** The language of an address: "/zh/vendors" and "/zh" are Chinese, "/vendors" is English. */
export function localeFromPath(pathname: string): Locale {
  for (const prefix of PREFIXED_LOCALES) {
    if (pathname === `/${prefix}` || pathname.startsWith(`/${prefix}/`)) return prefix;
  }
  return DEFAULT_LOCALE;
}

/** The English address of a page in any language: "/zh/vendors" becomes "/vendors", "/zh" becomes "/". */
export function stripLocale(pathname: string): string {
  const locale = localeFromPath(pathname);
  if (locale === DEFAULT_LOCALE) return pathname;
  return pathname.slice(locale.length + 1) || "/";
}

/** Puts a language's prefix on any address: "/foo" becomes "/zh/foo", "/" becomes "/zh", "/#how" becomes "/zh#how".
 *  English, a #section on the same page, a full URL and an address already in a language are returned as they are.
 *  Use it only where the page may not exist in that language (the language switch on a page-not-found page, which
 *  has a copy under every prefix). For a link to a page, use localizedPath. */
export function prefixPath(path: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE || !path.startsWith("/") || path.startsWith("//")) return path;
  if (localeFromPath(path.split(/[?#]/)[0]) !== DEFAULT_LOCALE) return path; // already in a language
  const home = /^\/(?=$|[?#])/.test(path);
  return home ? `/${locale}${path.slice(1)}` : `/${locale}${path}`;
}

/** A link to a page of this site, in a language, when that page is translated. Only the home page is (the vendor and
 *  portal pages are English only), so localizedPath("/", "zh") is "/zh" and "/#how" is "/zh#how", while
 *  localizedPath("/vendors", "zh") stays "/vendors". Takes an English address, with or without a query or #section. */
export function localizedPath(path: string, locale: Locale): string {
  const page = path.split(/[?#]/)[0];
  if (!(LOCALIZED_PAGES as readonly string[]).includes(page)) return path;
  return prefixPath(path, locale);
}

/** The language of the page being shown. */
export function useLocale(): Locale {
  return localeFromPath(useLocation().pathname);
}
