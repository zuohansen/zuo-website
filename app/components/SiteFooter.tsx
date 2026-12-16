import { Link } from "./kit/Link";
import { BrandName } from "./Brand";
import { wrapClass } from "./Wrap";

/** home: the home page (pitch, and links to its sections). vendor-pages: /vendors, /vendors/sign-in,
 *  /vendors/account and the portal pages (links to Home, How it works, For vendors and Contact). */
export type FooterVariant = "home" | "vendor-pages";

const HOME_PITCH =
  "Property management with no monthly fee, for single-family rentals and multi-family rentals with up to four units. Available in New York City, the Tri-State area, Greater Atlanta and Greater Toronto. Coming soon across the U.S. and Canada.";
const VENDOR_PITCH =
  "Repair-first property management for single-family rentals and multi-family rentals with up to four units. Available in New York City, the Tri-State area, Greater Atlanta and Greater Toronto. Coming soon across the U.S. and Canada.";

const LINKS: Record<FooterVariant, readonly (readonly [string, string])[]> = {
  home: [
    ["#mission", "Mission"],
    ["#problems", "What we fix"],
    ["#how", "How it works"],
    ["#pricing", "Pricing"],
    ["#about", "About"],
    ["#contact", "Contact"],
    ["/vendors", "For vendors"],
  ],
  "vendor-pages": [
    ["/", "Home"],
    ["/#how", "How it works"],
    ["/vendors", "For vendors"],
    ["/#contact", "Contact"],
  ],
};

// Every paragraph in the footer is 14px and at most 65 characters wide.
const para = "max-w-prose text-sm";

/** The night footer: brand, a line about the business, links, and the copyright and analytics line. */
/** `analytics` is false on pages that load no analytics, so the cookie line is left out. */
export function SiteFooter({ variant, analytics = true }: { variant: FooterVariant; analytics?: boolean }) {
  return (
    <footer className="site-footer border-t border-night-line bg-night text-night-muted">
      <div className={`wrap ${wrapClass} footer-inner grid grid-cols-1 items-start gap-x-10 gap-y-4 py-10 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_auto]`}>
        <div className="footer-brand grid gap-2.5">
          <BrandName className="text-night-ink" />
          <p className={para}>{variant === "home" ? HOME_PITCH : VENDOR_PITCH}</p>
        </div>
        <nav className="footer-nav flex flex-wrap -ml-2 gap-2 justify-self-start md:-mr-2 md:ml-0 md:justify-self-end" aria-label="Footer">
          {LINKS[variant].map(([href, label]) => (
            <Link key={href} variant="plain" className="inline-flex min-h-11 items-center rounded-md px-2 text-night-ink hovered:bg-night-ink/10 hovered:underline pressed:bg-night-ink/20" href={href}>
              {label}
            </Link>
          ))}
        </nav>
        <p className="fine col-span-full max-w-prose text-sm">
          © 2026 Prospect Horizon Properties.
          {analytics ? " We use analytics cookies to see how visitors use this page, so we can improve it." : null}
        </p>
      </div>
    </footer>
  );
}
