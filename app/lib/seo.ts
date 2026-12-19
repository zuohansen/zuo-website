// Link previews (the card a chat app or social site shows when someone pastes a link) for the public pages, from one
// map. app/root.tsx renders these tags in <head> by path. A page that isn't in the map gets no preview: the private
// pages (/vendors/account, /vendors/continue, /visits/confirm, /account/action, /reference, /tenants/invite) and the
// page-not-found page.
//
// The picture is public/og/prospect-horizon.png, made by `node app/lib/share-image.mjs`.

export const SITE_URL = "https://prospecthorizon.properties";
export const SHARE_IMAGE = `${SITE_URL}/og/prospect-horizon.png`;
export const SHARE_IMAGE_ALT = "A street of small rentals at night, with the words: Prospect Horizon Properties";

/** The home page's <title>: what people search for first, then the name. Search engines show about 60 characters,
 *  so the words that matter come before the name. */
export const HOME_TITLE = "Property management with no monthly fee · Prospect Horizon Properties";

/** Every public page's preview summary: today's home page headline. */
export const SHARE_DESCRIPTION = "No monthly fee. No markups. We get paid only when we save you money.";

type Preview = {
  /** Same as the page's own <title>; test/share.test.js checks they match. */
  title: string;
  /** The description for search, for a page whose route doesn't export one. */
  searchDescription?: string;
};

const PREVIEWS: Record<string, Preview> = {
  "/": { title: HOME_TITLE },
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

/** The preview tags for a path, or null when the page has none. */
export function previewFor(pathname: string) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const preview = PREVIEWS[path];
  if (!preview) return null;
  return {
    path,
    title: preview.title,
    searchDescription: preview.searchDescription,
    url: SITE_URL + (path === "/" ? "/" : path),
  };
}
