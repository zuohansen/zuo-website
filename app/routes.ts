import { type RouteConfig, index, route } from "@react-router/dev/routes";
import { PREFIXED_LOCALES } from "./i18n/pages";

// The English site is every page below. Only the logged-out marketing experience is translated (Hansen, 2026-12-18):
// the home page and the page-not-found page are routes three times, at today's address (English), under /zh and under
// /es. The files are the same; only the address and the route's id differ (ids must be unique). The language is read
// from the address (app/i18n/locale.ts), so one page file renders in all three. The pages to prerender are listed in
// app/i18n/pages.ts; the vendor and portal pages have no /zh or /es copy.
const idOf = (prefix: string, file: string) => `${prefix}/${file.replace(/\.tsx$/, "")}`;

export default [
  index("routes/home.tsx"),
  route("vendors", "routes/vendors.tsx"),
  route("vendors/sign-in", "routes/vendor-sign-in.tsx"),
  route("vendors/account", "routes/vendor-account.tsx"),
  route("vendors/continue", "routes/vendor-continue.tsx"),
  route("visits/confirm", "routes/visit-confirm.tsx"),
  route("owners", "routes/owners.tsx"),
  route("tenants", "routes/tenants.tsx"),
  route("tenants/invite", "routes/tenant-invite.tsx"),
  route("account/action", "routes/account-action.tsx"),
  route("reference", "routes/reference.tsx"),
  // Any other address: the page-not-found page (prerendered at /404; the Worker serves it with status 404).
  route("*", "routes/not-found.tsx"),

  // The translated copies: /zh (the home page) and /zh/* (that language's page-not-found page), and the same for /es.
  ...PREFIXED_LOCALES.flatMap((prefix) => [
    route(prefix, "routes/home.tsx", { id: idOf(prefix, "routes/home.tsx") }),
    route(`${prefix}/*`, "routes/not-found.tsx", { id: idOf(prefix, "routes/not-found.tsx") }),
  ]),
] satisfies RouteConfig;
