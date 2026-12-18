import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, useLocation, useMatches } from "react-router";
import type { Route } from "./+types/root";
import { POSTHOG_LOADER } from "./lib/posthog-snippet";
import { SHARE_DESCRIPTION, SHARE_IMAGE, SHARE_IMAGE_ALT, previewFor } from "./lib/seo";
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
function analyticsScript(options: Record<string, unknown>) {
  return `if (/(^|\\.)prospecthorizon\\.properties$/.test(location.hostname)) {
${POSTHOG_LOADER}
posthog.init(${JSON.stringify(POSTHOG_KEY)}, Object.assign({
  api_host: location.origin + "/relay",
  ui_host: "https://us.posthog.com",
  person_profiles: "identified_only",
  capture_pageview: true,
  capture_pageleave: true
}, ${JSON.stringify(options)}));
posthog.register({ environment: /^stag\\./.test(location.hostname) ? "staging" : "production" });
}`;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const matches = useMatches();
  const handle = (matches[matches.length - 1]?.handle ?? {}) as PageHandle;
  const preview = previewFor(useLocation().pathname);
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
        <Meta />
        {preview ? (
          <>
            {preview.searchDescription ? <meta name="description" content={preview.searchDescription} /> : null}
            <meta property="og:site_name" content="Prospect Horizon Properties" />
            <meta property="og:type" content="website" />
            <meta property="og:title" content={preview.title} />
            <meta property="og:description" content={SHARE_DESCRIPTION} />
            <meta property="og:url" content={preview.url} />
            <meta property="og:image" content={SHARE_IMAGE} />
            <meta property="og:image:width" content="1200" />
            <meta property="og:image:height" content="630" />
            <meta property="og:image:alt" content={SHARE_IMAGE_ALT} />
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={preview.title} />
            <meta name="twitter:description" content={SHARE_DESCRIPTION} />
            <meta name="twitter:image" content={SHARE_IMAGE} />
          </>
        ) : null}
        {handle.headScripts?.map((code, i) => <script key={i} dangerouslySetInnerHTML={{ __html: code }} />)}
        {handle.analytics ? <script dangerouslySetInnerHTML={{ __html: analyticsScript(handle.analytics) }} /> : null}
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="preload" href="/fonts/public-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/source-serif-4-latin-opsz-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <Links />
      </head>
      <body>
        {children}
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
  return (
    <main className="mx-auto max-w-site px-5 py-24">
      <h1 className="text-h2">{notFound ? "We can't find that page" : "Something went wrong"}</h1>
      <p className="mt-4">
        <a href="/">Go to the home page</a>
      </p>
    </main>
  );
}
