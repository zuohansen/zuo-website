import { Link } from "./kit/Link";
import { BrandName } from "./Brand";
import { LanguageLinks } from "./LanguageSwitch";
import { wrapClass } from "./Wrap";
import { localizedPath, useLocale } from "../i18n/locale";
import { useT } from "../i18n/useT";

/** home: the home page (pitch, and links to its sections). vendor-pages: /vendors, /vendors/sign-in,
 *  /vendors/account and the portal pages (links to Home, How it works, For vendors and Contact). */
export type FooterVariant = "home" | "vendor-pages";

// Each link is its address and the key of its words in the messages (footer.links).
const LINKS = {
  home: [
    ["#problems", "problems"],
    ["#how", "how"],
    ["#pricing", "pricing"],
    ["#about", "about"],
    ["#contact", "contact"],
    ["/vendors", "vendors"],
  ],
  "vendor-pages": [
    ["/", "home"],
    ["/#how", "how"],
    ["/vendors", "vendors"],
    ["/#contact", "contact"],
  ],
} as const;

// Every paragraph in the footer is 14px and at most 65 characters wide.
const para = "max-w-prose text-sm";

// The three language names: small, muted, each with a 44px tap target.
const languageLink =
  "inline-flex min-h-11 items-center rounded-md px-2 text-sm text-night-muted no-underline outline-0 hovered:bg-night-ink/10 hovered:text-night-ink hovered:underline pressed:bg-night-ink/20 aria-[current=true]:font-semibold aria-[current=true]:text-night-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(color:--focus)";

/** The night footer: brand, a line about the business, links, the three languages (translated pages only), and the
 *  copyright and analytics line. */
/** `analytics` is false on pages that load no analytics, so the cookie line is left out. */
/** `languages` adds the row of the three language names; only the translated pages (the home page and the
 *  page-not-found page) ask for it. */
export function SiteFooter({ variant, analytics = true, languages = false }: { variant: FooterVariant; analytics?: boolean; languages?: boolean }) {
  const t = useT();
  const locale = useLocale();
  return (
    <footer className="site-footer border-t border-night-line bg-night text-night-muted">
      <div className={`wrap ${wrapClass} footer-inner grid grid-cols-1 items-start gap-x-10 gap-y-4 py-10 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_auto]`}>
        <div className="footer-brand grid gap-2.5">
          <BrandName className="text-night-ink" />
          <p className={para}>{t.footer.pitch}</p>
        </div>
        <nav className="footer-nav flex flex-wrap -ml-2 gap-2 justify-self-start md:-mr-2 md:ml-0 md:justify-self-end" aria-label={t.footer.navLabel}>
          {LINKS[variant].map(([href, key]) => (
            <Link key={href} variant="plain" className="inline-flex min-h-11 items-center rounded-md px-2 text-night-ink hovered:bg-night-ink/10 hovered:underline pressed:bg-night-ink/20" href={localizedPath(href, locale)}>
              {t.footer.links[key]}
            </Link>
          ))}
        </nav>
        {languages ? (
          <nav className="footer-languages col-span-full -ml-2 flex flex-wrap gap-x-2 md:-mr-2" aria-label={t.language.label}>
            <LanguageLinks linkClass={languageLink} />
          </nav>
        ) : null}
        <p className="fine col-span-full max-w-prose text-sm">
          {t.footer.copyright}
          {analytics ? ` ${t.footer.analytics}` : null}
        </p>
      </div>
    </footer>
  );
}
