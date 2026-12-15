// Where the page is running. Read these only in the browser (in effects or event handlers), never while the page
// is being built ahead of time.

/** The real site or staging: prospecthorizon.properties and its subdomains. Analytics loads only here. */
export const isRealSite = () => /(^|\.)prospecthorizon\.properties$/.test(location.hostname);

/** Staging: stag.prospecthorizon.properties. */
export const isStaging = () => /^stag\./.test(location.hostname);

/** Forms send only on the real site, a workers.dev address or this Mac; elsewhere they show the "Preview" note. */
export const canSend = () =>
  isRealSite() || /\.workers\.dev$/.test(location.hostname) || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
