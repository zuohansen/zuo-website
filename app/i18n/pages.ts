// The one list of pages that exist in every language. routes.ts builds each route once per language from it,
// react-router.config.ts prerenders each one, and worker/index.js decides what to redirect and what to serve from it.
// No imports: the Worker reads this file too.
//
// Only the logged-out marketing experience is translated (Hansen, 2026-12-18): the home page, with its contact form,
// and the page-not-found page. The vendor and portal pages stay English only, with no /zh or /es copy.

/** The prefix each non-English language lives under: /zh/vendors, /es/vendors. English has none. */
export const PREFIXED_LOCALES = ["zh", "es"] as const;

/** The pages that are translated, as English addresses. The home page is "/". The page-not-found page is translated
 *  too, but it has no address of its own to list: each language has /zh/404 and /es/404. */
export const LOCALIZED_PAGES = ["/"] as const;

/** Pages built in English only: the vendor and portal pages, and the design reference (a staging tool). */
export const ENGLISH_ONLY_PAGES = [
  "/vendors",
  "/vendors/sign-in",
  "/vendors/account",
  "/vendors/continue",
  "/visits/confirm",
  "/owners",
  "/tenants",
  "/tenants/invite",
  "/account/action",
  "/reference",
] as const;

/** "/vendors" in Chinese is "/zh/vendors"; the home page is "/zh". */
function prefixed(prefix: string, path: string) {
  return path === "/" ? `/${prefix}` : `/${prefix}${path}`;
}

/** Every address the build prerenders: every English page, the page-not-found page, and each language's copy of the
 *  home page and its own page-not-found page (/zh/404). */
export function prerenderPaths(): string[] {
  return [
    ...LOCALIZED_PAGES,
    ...ENGLISH_ONLY_PAGES,
    "/404",
    ...PREFIXED_LOCALES.flatMap((prefix) => [...LOCALIZED_PAGES.map((p) => prefixed(prefix, p)), `/${prefix}/404`]),
  ];
}
