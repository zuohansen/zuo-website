import { useEffect, useState, type KeyboardEvent } from "react";
import { type PressEvent } from "react-aria-components";
import { BrandMark, BrandName } from "./Brand";
import { LinkButton } from "./Button";
import { Icon } from "./Icon";
import { Button as KitButton } from "./kit/Button";
import { Link } from "./kit/Link";
import { trackCtaClick } from "./cta";
import { wrapClass } from "./Wrap";
import "./site-header.css";

// Screen widths are Tailwind's: the full nav shows from lg (1024px up), and the phone Menu below it. The header
// row is a container, so the brand mark can hide on a very narrow phone (the row under 20rem) without a custom width.

const brandLink =
  "brand mr-auto inline-flex min-h-11 min-w-0 items-center gap-2 text-night-ink no-underline";
const headerRow = `wrap ${wrapClass} @container header-inner relative flex min-h-(--header-h) items-center gap-x-5 gap-y-2 max-sm:gap-2 max-sm:pl-3 max-sm:pr-3`;
const headerBox = "site-header z-30 border-b border-night-line bg-night text-night-ink sticky";

/** The simpler header on /vendors, /vendors/sign-in and /vendors/account: the brand only, linking home. */
export function SimpleHeader() {
  return (
    <header className={`${headerBox} top-[env(safe-area-inset-top,0px)]`}>
      <div className={headerRow}>
        <Link variant="plain" className={brandLink} href="/" aria-label="Prospect Horizon Properties home">
          <BrandMark />
          <BrandName />
        </Link>
      </div>
    </header>
  );
}

// ---------- The home page header ----------

// The pills' look lives in site-header.css, on the plain `top-link` class.
const topLink = "top-link";
// The pill icons show from sm up; on a phone the three pills need the room (text alone is 290px wide at 320px).
const topIcon = "text-lamp max-sm:hidden";

const SECTIONS = [
  ["#mission", "Mission"],
  ["#problems", "What we fix"],
  ["#how", "How it works"],
  ["#pricing", "Pricing"],
  ["#about", "About"],
] as const;

// Section links: muted, with an amber underline on the current section; in the phone menu, full-width 44px rows.
const navLink =
  "font-sans text-base leading-tight font-medium text-night-muted no-underline rounded-md px-3 py-2.5 min-h-11 inline-flex items-center hovered:bg-night-ink/10 hovered:text-night-ink pressed:bg-night-ink/20 aria-[current=true]:text-night-ink aria-[current=true]:shadow-[inset_0_-2px_0_var(--lamp)] max-lg:flex max-lg:rounded-none max-lg:border-b max-lg:border-night-line max-lg:px-0.5 max-lg:py-3.5 max-lg:text-left max-lg:text-lg max-lg:aria-[current=true]:text-lamp max-lg:aria-[current=true]:shadow-none";
// The menu's extra rows (Tenant login, Owner login, Vendors), shown on phones only. Like the old page since the
// portal (2026-12-15), all three are links inside the menu, so they share the section links' look.
const navExtra = `nav-extra ${navLink} lg:hidden`;

/** The home page header: the account bar (Tenant login, Owner login, Vendors), which scrolls away, then the sticky
 *  row with the brand, the section nav, "Get started" and, below 1024px wide, the Menu button.
 *  It tracks its own clicks (`cta_clicked`, place "header") and highlights the section in view: it watches every
 *  `main > section[id]` on the page. */
export function HomeHeader() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);

  // The current section in the nav: the section crossing the middle of the screen.
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setCurrent(entry.target.id)),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    document.querySelectorAll("main > section[id]").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  // Any link in the menu closes it.
  const navPress = (e: PressEvent, tracked = false) => {
    setOpen(false);
    if (tracked) trackCtaClick(e.target);
  };

  // Escape closes the open menu and puts focus back on the Menu button.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      setOpen(false);
      document.getElementById("menu-btn")?.focus();
    }
  };

  return (
    <header onKeyDown={onKeyDown} className={`${headerBox} with-top-bar top-[calc(env(safe-area-inset-top,0px)_-_var(--top-h))]`}>
      <nav className="top-bar border-b border-night-line bg-night-2" aria-label="Accounts and vendors">
        <div className={`wrap ${wrapClass} top-bar-inner flex min-h-[calc(var(--top-h)_-_1px)] items-center justify-center gap-2 sm:justify-end`}>
          {/* Plain links with exactly the old markup: the portal tests look for `<a class="top-link" href="/tenants">`. */}
          <a className={topLink} href="/tenants" onClick={(e) => trackCtaClick(e.currentTarget)}>
            <Icon name="user" size={16} className={topIcon} />
            Tenant login
          </a>
          <a className={topLink} href="/owners" onClick={(e) => trackCtaClick(e.currentTarget)}>
            <Icon name="house" size={16} className={topIcon} />
            Owner login
          </a>
          <a className={topLink} href="/vendors" onClick={(e) => trackCtaClick(e.currentTarget)}>
            <Icon name="wrench" size={16} className={topIcon} />
            Vendors
          </a>
        </div>
      </nav>
      <div className={headerRow}>
        <Link variant="plain" className={brandLink} href="#home" aria-label="Prospect Horizon Properties, back to top">
          <BrandMark />
          <BrandName />
        </Link>
        <nav
          id="main-nav"
          aria-label="Sections"
          className={`main-nav ${open ? "open max-lg:flex" : "max-lg:hidden"} items-center gap-0.5 lg:flex max-lg:absolute max-lg:top-full max-lg:right-0 max-lg:left-0 max-lg:flex-col max-lg:items-stretch max-lg:gap-2 max-lg:border-b max-lg:border-night-line max-lg:bg-night max-lg:pt-1 max-lg:pr-[max(1rem,env(safe-area-inset-right,0px))] max-lg:pb-4 max-lg:pl-[max(1rem,env(safe-area-inset-left,0px))]`}
        >
          {SECTIONS.map(([href, label]) => (
            <Link
              key={href}
              variant="plain"
              className={navLink}
              href={href}
              aria-current={current !== null && href === `#${current}` ? "true" : undefined}
              onPress={(e) => navPress(e)}
            >
              {label}
            </Link>
          ))}
          <Link variant="plain" className={navExtra} href="/tenants" onPress={(e) => navPress(e, true)}>
            Tenant login
          </Link>
          <Link variant="plain" className={navExtra} href="/owners" onPress={(e) => navPress(e, true)}>
            Owner login
          </Link>
          <Link variant="plain" className={navExtra} href="/vendors" onPress={(e) => navPress(e, true)}>
            Vendors
          </Link>
        </nav>
        <div className="header-actions flex items-center gap-2">
          <LinkButton href="#contact" size="sm" trackCta className="whitespace-nowrap max-sm:px-3">
            Get started
          </LinkButton>
          <KitButton
            id="menu-btn"
            variant="ghost"
            size="sm"
            className="menu-btn border-night-line lg:hidden max-sm:w-11 max-sm:px-0"
            aria-expanded={open}
            aria-controls="main-nav"
            aria-label="Menu"
            onPress={() => setOpen((o) => !o)}
          >
            <Icon name="menu" size={20} className="menu-icon" />
            <span className="menu-text max-sm:hidden">Menu</span>
          </KitButton>
        </div>
      </div>
    </header>
  );
}
