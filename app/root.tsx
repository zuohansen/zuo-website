import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, useLocation, useMatches } from "react-router";
import { I18nProvider } from "react-aria-components";
import type { Route } from "./+types/root";
import { POSTHOG_LOADER } from "./lib/posthog-snippet";
import { SITE_URL, previewFor } from "./lib/seo";
import { HREFLANG, HTML_LANG, LOCALES, OG_LOCALE, localeFromPath, localizedPath, stripLocale, type Locale } from "./i18n/locale";
import { LOCALIZED_PAGES } from "./i18n/pages";
import { getMessages } from "./i18n/messages";
import "./fonts.css";
import "./app.css";

const POSTHOG_KEY = "phc_khMsPJ73JuxdM8eiqrKekXU2C3fpypFBqDSEwEpiifs2";

/** What each page sets through its `handle` export. */
export type PageHandle = {
  /** Scripts that run first in <head>, before analytics loads. For example: sending GitHub Pages visitors to the
   *  real site, or taking an invite key out of the address bar so it never reaches PostHog. */
  headScripts?: string[];
  /** This page's PostHog settings, added to the shared ones below. Leave it out (or `false`) for no analytics. */
  analytics?: Record<string, unknown> | false;
};

// The same PostHog setup every old page had, on the real site and staging only. Each page adds its own recording
// and capture settings. Links between pages are full page loads, so each page's settings always apply.
function analyticsScript(options: Record<string, unknown>, locale: Locale) {
  return `if (/(^|\\.)prospecthorizon\\.properties$/.test(location.hostname)) {
${POSTHOG_LOADER}
posthog.init(${JSON.stringify(POSTHOG_KEY)}, Object.assign({
  api_host: location.origin + "/relay",
  ui_host: "https://us.posthog.com",
  person_profiles: "identified_only",
  capture_pageview: true,
  capture_pageleave: true
}, ${JSON.stringify(options)}));
posthog.register({ environment: /^stag\\./.test(location.hostname) ? "staging" : "production", language: ${JSON.stringify(locale)} });
}`;
}

/** The page's address in every language, for search engines (<link rel="alternate" hreflang>): the English page, each
 *  translation, and x-default (English) for visitors whose language isn't offered. Only the home page has them. */
function alternateLinks(pathname: string) {
  const path = stripLocale(pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname);
  if (!(LOCALIZED_PAGES as readonly string[]).includes(path)) return null;
  const url = (locale: Locale) => SITE_URL + localizedPath(path, locale);
  return [
    ...LOCALES.map((locale) => ({ hrefLang: HREFLANG[locale], href: url(locale) })),
    { hrefLang: "x-default", href: url("en") },
  ];
}

const ARIA_LOCALE: Record<Locale, string> = { en: "en-US", zh: "zh-CN", es: "es-MX" };

export function Layout({ children }: { children: React.ReactNode }) {
  const matches = useMatches();
  const handle = (matches[matches.length - 1]?.handle ?? {}) as PageHandle;
  const { pathname } = useLocation();
  const locale = localeFromPath(pathname);
  const preview = previewFor(pathname);
  const alternates = alternateLinks(pathname);
  return (
    <html lang={HTML_LANG[locale]}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
        <Meta />
        {preview ? (
          <>
            {preview.searchDescription ? <meta name="description" content={preview.searchDescription} /> : null}
            <meta property="og:site_name" content="Prospect Horizon Properties" />
            <meta property="og:type" content="website" />
            {preview.translated ? (
              <>
                <meta property="og:locale" content={OG_LOCALE[locale]} />
                {LOCALES.filter((l) => l !== locale).map((l) => (
                  <meta key={l} property="og:locale:alternate" content={OG_LOCALE[l]} />
                ))}
              </>
            ) : null}
            <meta property="og:title" content={preview.title} />
            <meta property="og:description" content={preview.description} />
            <meta property="og:url" content={preview.url} />
            <meta property="og:image" content={preview.image} />
            <meta property="og:image:width" content="1200" />
            <meta property="og:image:height" content="630" />
            <meta property="og:image:alt" content={preview.imageAlt} />
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={preview.title} />
            <meta name="twitter:description" content={preview.description} />
            <meta name="twitter:image" content={preview.image} />
          </>
        ) : null}
        {alternates?.map((a) => <link key={a.hrefLang} rel="alternate" hrefLang={a.hrefLang} href={a.href} />)}
        {handle.headScripts?.map((code, i) => <script key={i} dangerouslySetInnerHTML={{ __html: code }} />)}
        {handle.analytics ? <script dangerouslySetInnerHTML={{ __html: analyticsScript(handle.analytics, locale) }} /> : null}
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="preload" href="/fonts/public-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/source-serif-4-latin-opsz-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <Links />
      </head>
      <body>
        {/* React Aria's own labels and announcements follow the page's language, not the browser's. */}
        <I18nProvider locale={ARIA_LOCALE[locale]}>{children}</I18nProvider>
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const locale = localeFromPath(useLocation().pathname);
  const t = getMessages(locale);
  return (
    <main className="mx-auto max-w-site px-5 py-24">
      <h1 className="text-h2">{notFound ? t.notFound.heading : t.error.heading}</h1>
      <p className="mt-4">
        <a href={localizedPath("/", locale)}>{t.common.homeLink}</a>
      </p>
    </main>
  );
}
