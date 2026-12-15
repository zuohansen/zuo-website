import { Link as AriaLink } from "react-aria-components";
import { BrandName } from "./Brand";
import { wrapClass } from "./Wrap";

/** home: the home page (pitch, and links to its sections). vendors: /vendors. vendor-pages: /vendors/sign-in and
 *  /vendors/account (same as vendors, plus a Vendors link). */
export type FooterVariant = "home" | "vendors" | "vendor-pages";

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
  ],
  vendors: [
    ["/", "Home"],
    ["/#how", "How it works"],
    ["/#contact", "Contact"],
  ],
  "vendor-pages": [
    ["/", "Home"],
    ["/#how", "How it works"],
    ["/vendors", "Vendors"],
    ["/#contact", "Contact"],
  ],
};

// The old `.footer-inner p` rule: every paragraph in the footer is 0.95rem and at most 46ch wide.
const para = "max-w-[46ch] text-[0.95rem]";

/** The night footer: brand, a line about the business, links, and the copyright and analytics line. */
export function SiteFooter({ variant }: { variant: FooterVariant }) {
  return (
    <footer className="site-footer border-t border-night-line bg-night text-night-muted">
      <div className={`wrap ${wrapClass} footer-inner grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-start gap-x-[40px] gap-y-[16px] py-[40px] max-[721px]:grid-cols-[minmax(0,1fr)]`}>
        <div className="footer-brand grid gap-[10px]">
          <BrandName className="text-night-ink" />
          <p className={para}>{variant === "home" ? HOME_PITCH : VENDOR_PITCH}</p>
        </div>
        <nav className="footer-nav flex flex-wrap gap-x-[20px] gap-y-[4px] justify-self-end max-[721px]:justify-self-start" aria-label="Footer">
          {LINKS[variant].map(([href, label]) => (
            <AriaLink key={href} className="py-[6px] text-night-ink no-underline hover:underline" href={href}>
              {label}
            </AriaLink>
          ))}
        </nav>
        <p className="fine col-span-full max-w-[46ch] text-[0.82rem]">
          © 2026 Prospect Horizon Properties. We use analytics cookies to see how visitors use this page, so we can improve it.
        </p>
      </div>
    </footer>
  );
}
