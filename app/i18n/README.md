# Languages (developer note)

The site has three languages. English is the default and keeps today's addresses. Chinese (Simplified, for a Mainland
reader) lives under `/zh` and Mexican Spanish under `/es`. The page files are built once per language from the same
React code; only the words differ.

**Only the logged-out marketing experience is translated** (Hansen, 2026-12-18): the home page (with its contact form,
address suggestions and booking step) and the page-not-found page. The vendor and portal pages (`/vendors`,
`/vendors/sign-in`, `/vendors/account`, `/vendors/continue`, `/visits/confirm`, `/owners`, `/tenants`,
`/tenants/invite`, `/account/action`) and `/reference` stay English only: no `/zh` or `/es` copy, no language switch,
no redirect.

| Language | Home page | Page not found | `<html lang>` | hreflang |
|---|---|---|---|---|
| English | `/` | `/404` (served for any unknown address) | `en` | `en` (also `x-default`) |
| Chinese | `/zh` | `/zh/404` (served for any unknown `/zh/…`) | `zh-Hans` | `zh-Hans` |
| Spanish | `/es` | `/es/404` (served for any unknown `/es/…`) | `es-MX` | `es` |

The list is `LOCALIZED_PAGES` in `pages.ts` (just `"/"`). Routes, prerendering and the Worker all read it, so adding a
page to it (and to `seo.pages` in the messages) is how a page joins the translated set.

## Files

| File | What it holds |
|---|---|
| `pages.ts` | The one list of translated pages. `routes.ts`, `react-router.config.ts` and `worker/index.js` all read it. |
| `locale.ts` | `localeFromPath`, `stripLocale`, `useLocale()`, the `<html lang>` and hreflang values, and two link helpers: `localizedPath(href, locale)` (puts the prefix on a link only when that page is translated, so `"/vendors"` stays `"/vendors"` on a Chinese page) and `prefixPath` (always puts the prefix on; only the language switch uses it, for the page-not-found page). |
| `messages/en.ts` | The English words, grouped by area. The source of truth. Imports nothing at run time. |
| `messages/zh.ts`, `messages/es.ts` | Typed `Messages`, the same shape as English. A missing key fails `npm run typecheck`. |
| `messages/index.ts` | `getMessages(locale)` for code outside React (a route's `meta`, tests). |
| `useT.ts` | `const t = useT()` inside a component. |
| `keep-english.ts` | Names that are never translated (the business, Stripe, Zelle…). |
| `format.ts` | Dates, times and numbers through `Intl`. Prices stay in dollars: `formatPrice(1150)` is `$1,150`. |

## Add a string

1. Add the key to `messages/en.ts`, in the group for its area (`common`, `header`, `footer`, `notFound`, or a new group
   named for the page, such as `vendors` or `owners`).
2. Add the same key to `messages/zh.ts` and `messages/es.ts`. Until a translator fills it in, copy the English value.
   `npm run typecheck` fails if you forget.
3. Use it: `const t = useT(); … {t.footer.copyright}`.
4. A message with a name or number in it is a function, so each language can put the value where its grammar wants it:
   `greeting: (first: string) => \`Thanks, ${first}.\``, used as `t.contact.greeting(first)`.
5. Links to other pages go through `localizedPath(href, locale)` (`useLocale()` gives the locale), so a Chinese home
   page links to the Chinese home page and to the English vendor and sign-in pages. A `#section` link on the same
   page needs nothing.
6. Names in `keep-english.ts` stay in English in every language.
7. Never type a size or colour by hand (`npm run check:design`); Chinese text uses the same classes.

`node scripts/check-i18n.mjs` lists every zh and es value that is still the English one. It only reports until
translators run `node scripts/check-i18n.mjs --strict` (or set `STRICT = true` in `test/i18n.test.js`), which fails
when any value is still English.

## How a page group is extracted and translated

Only the home page's groups (hero, problems, how it works, results, tenants, pricing, about, contact) are translated.

1. Pick one group (for example the contact section). Read its files and move every visible string, `aria-label`, `title`,
   placeholder and error message into `messages/en.ts` under a group named for the page. Replace the string with
   `t.group.key`. The English page must read word for word as before; compare the built HTML before and after.
2. Make the page's `meta` read its words from the messages: `meta: ({ location }) => [{ title: getMessages(localeFromPath(location.pathname)).vendors.title }]`.
   The home page's link preview is `seo.pages["/"]` (the title must equal the page's own `<title>`). The English-only
   pages' previews stay in `app/lib/seo.ts`.
3. Add the keys to `zh.ts` and `es.ts` (English copy first), then have them translated. Link every internal address
   through `localizedPath`.
4. Numbers, dates and times use `format.ts`, never `toLocaleString()` with no language.
5. The Worker's own words (the page titles in `shellPage`, emails, API error messages) are English, and so are the pages
   they serve: none of them is translated.
6. Run `npm run typecheck`, `npm run build`, `npx vitest run`, `npm run check:design` and `npm run test:visual`.
   Update baselines only for a change you meant, and say which.

The home and page-not-found routes are the same files three times (`routes.ts` gives each copy its own id). Anything a page file computes from
the address should use `useLocale()` or `useLocation()`, never a hard-coded `/`.

## How detection and the cookie work

All of it is in `worker/index.js` (`chooseLanguage`, `languagePage`).

- **The switch** (`app/components/LanguageSwitch.tsx`: the header menu, the phone menu group, the footer links) sets the
  cookie `ph_lang` (`en`, `zh` or `es`; one year, `Path=/`, `SameSite=Lax`) and loads the same page in that language,
  keeping the query and the `#section`.
- **The switch appears only where a translation exists**: the home header, the home phone menu, the home footer, and
  the page-not-found page (header and footer). Every other page has none.
- **Detection** runs only for a GET that accepts `text/html`, on the English home page `/`. It never touches the vendor
  and portal pages, `/api`, files, `/reference`, or an address that already starts with `/zh` or `/es`.
  1. Cookie `ph_lang` = `zh` or `es`: answer `302` to that language's home page, keeping the query. `en`: serve English.
  2. No (valid) cookie: read `Accept-Language`, sort by q-value, and take the first tag that is `zh*`, `es*` or `en*`.
     Nothing the site has, or no `Accept-Language` at all (most search engines), is English.
  3. The redirect carries `Vary: Accept-Language, Cookie` and `Cache-Control: private, no-store`.
- **A language's own addresses**: `/zh` and `/es` serve the built home page; anything else under them (`/zh/vendors`,
  `/zh/unknown`, `/zh/404`) gets that language's page-not-found page with status 404.
- **Search engines** find each language through the `<link rel="alternate" hreflang>` links in the home page's
  `<head>` (set in `app/root.tsx`) and each language's own address; they are never redirected.
- **Analytics**: PostHog gets a `language` property (`en`, `zh`, `es`) with every event. No new events.
- **Contact form**: the page sends its locale with the lead. The lead email has a `Language:` line; the database is
  unchanged.
