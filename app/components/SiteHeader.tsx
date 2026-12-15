import { useEffect, useState } from "react";
import { Button as AriaButton, Link as AriaLink, type PressEvent } from "react-aria-components";
import { openLogin, type LoginKind } from "../lib/login";
import { BrandMark, BrandName } from "./Brand";
import { LinkButton } from "./Button";
import { trackCtaClick } from "./cta";
import { wrapClass } from "./Wrap";

// Breakpoints match the old site.css "max-width" rules: max-[561px] is "560px wide or less", and so on.

const brandLink =
  "brand mr-auto inline-flex min-h-[44px] items-center gap-[10px] text-night-ink no-underline max-[421px]:gap-[8px]";
const headerRow = `wrap ${wrapClass} header-inner relative flex min-h-(--header-h) items-center gap-x-[20px] gap-y-[8px] max-[401px]:gap-[8px] max-[361px]:pl-[12px] max-[361px]:pr-[12px]`;
const headerBox = "site-header z-30 border-b border-night-line bg-night text-night-ink sticky";

/** The simpler header on /vendors, /vendors/sign-in and /vendors/account: the brand only, linking home. */
export function SimpleHeader() {
  return (
    <header className={`${headerBox} top-[env(safe-area-inset-top,0px)]`}>
      <div className={headerRow}>
        <AriaLink className={brandLink} href="/" aria-label="Prospect Horizon Properties home">
          <BrandMark />
          <BrandName />
        </AriaLink>
      </div>
    </header>
  );
}

// ---------- The home page header ----------

const topLink =
  "top-link inline-flex min-h-[34px] cursor-pointer items-center gap-[7px] whitespace-nowrap rounded-full border-[1.5px] border-solid border-night-ink/40 bg-night px-[14px] py-[6px] font-sans text-[0.92rem] leading-[1.2] font-semibold text-night-ink no-underline transition-[border-color,color] duration-150 ease-[ease] hover:border-lamp hover:text-lamp-hover motion-reduce:transition-none max-[421px]:gap-[5px] max-[421px]:px-[10px] max-[421px]:text-[0.86rem]";
const topIcon = "flex-none text-lamp max-[351px]:hidden";

const PersonIcon = () => (
  <svg className={topIcon} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);
const HouseIcon = () => (
  <svg className={topIcon} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 11l9-7 9 7" />
    <path d="M5 10v10h14V10" />
    <path d="M10 20v-5h4v5" />
  </svg>
);
const WrenchIcon = () => (
  <svg className={topIcon} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14.7 6.3a4 4 0 0 0-5.2 5.2L3.6 17.4a1.7 1.7 0 0 0 2.4 2.4l5.9-5.9a4 4 0 0 0 5.2-5.2l-2.5 2.5-2.4-.6-.6-2.4z" />
  </svg>
);

const SECTIONS = [
  ["#mission", "Mission"],
  ["#problems", "What we fix"],
  ["#how", "How it works"],
  ["#pricing", "Pricing"],
  ["#about", "About"],
] as const;

// Section links: muted, with an amber underline on the current section; in the phone menu, full-width rows.
const navLink =
  "font-sans text-[0.97rem] leading-[1.2] font-medium text-night-muted no-underline px-[11px] py-[10px] hover:text-night-ink aria-[current=true]:text-night-ink aria-[current=true]:shadow-[inset_0_-2px_0_var(--lamp)] max-[1001px]:block max-[1001px]:border-b max-[1001px]:border-night-line max-[1001px]:px-[2px] max-[1001px]:py-[14px] max-[1001px]:text-left max-[1001px]:text-[1.05rem] max-[1001px]:aria-[current=true]:text-lamp max-[1001px]:aria-[current=true]:shadow-none";
// The menu's extra rows (Tenant login, Owner login), shown on phones only. As in the old CSS, the Vendors row keeps
// the section links' muted colour, and the two log-in rows are brighter and bolder.
const navExtra =
  "nav-extra hidden cursor-pointer border-0 bg-transparent px-[11px] py-[10px] font-sans text-[0.97rem] leading-[1.2] font-medium max-[1001px]:block max-[1001px]:border-b max-[1001px]:border-night-line max-[1001px]:px-[2px] max-[1001px]:py-[14px] max-[1001px]:text-left max-[1001px]:text-[1.05rem] max-[1001px]:font-semibold max-[1001px]:text-night-ink";

/** The home page header: the account bar (Tenant login, Owner login, Vendors), which scrolls away, then the sticky
 *  row with the brand, the section nav, "Get started" and, up to 1000px wide, the Menu button.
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

  // Tenant login and Owner login (in the bar or the menu) close the menu and open the log-in box.
  const login = (kind: LoginKind) => (e: PressEvent) => {
    setOpen(false);
    openLogin(kind);
    trackCtaClick(e.target);
  };
  // Any link in the menu closes it.
  const navPress = (e: PressEvent, tracked = false) => {
    setOpen(false);
    if (tracked) trackCtaClick(e.target);
  };

  return (
    <header className={`${headerBox} with-top-bar top-[calc(env(safe-area-inset-top,0px)_-_var(--top-h))]`}>
      <nav className="top-bar border-b border-night-line bg-night-2" aria-label="Accounts and vendors">
        <div className={`wrap ${wrapClass} top-bar-inner flex min-h-[calc(var(--top-h)_-_1px)] items-center justify-end gap-[8px] max-[421px]:justify-center max-[421px]:gap-[6px]`}>
          <AriaButton className={topLink} onPress={login("tenant")}>
            <PersonIcon />
            Tenant login
          </AriaButton>
          <AriaButton className={topLink} onPress={login("owner")}>
            <HouseIcon />
            Owner login
          </AriaButton>
          <AriaLink className={topLink} href="/vendors" onPress={(e) => trackCtaClick(e.target)}>
            <WrenchIcon />
            Vendors
          </AriaLink>
        </div>
      </nav>
      <div className={headerRow}>
        <AriaLink className={brandLink} href="#home" aria-label="Prospect Horizon Properties, back to top">
          <BrandMark />
          <BrandName />
        </AriaLink>
        <nav
          id="main-nav"
          aria-label="Sections"
          className={`main-nav ${open ? "open max-[1001px]:flex" : "max-[1001px]:hidden"} flex items-center gap-[2px] max-[1001px]:absolute max-[1001px]:top-full max-[1001px]:right-0 max-[1001px]:left-0 max-[1001px]:flex-col max-[1001px]:items-stretch max-[1001px]:gap-0 max-[1001px]:border-b max-[1001px]:border-night-line max-[1001px]:bg-night max-[1001px]:pt-[4px] max-[1001px]:pr-[max(16px,env(safe-area-inset-right,0px))] max-[1001px]:pb-[16px] max-[1001px]:pl-[max(16px,env(safe-area-inset-left,0px))]`}
        >
          {SECTIONS.map(([href, label]) => (
            <AriaLink
              key={href}
              className={navLink}
              href={href}
              aria-current={current !== null && href === `#${current}` ? "true" : undefined}
              onPress={(e) => navPress(e)}
            >
              {label}
            </AriaLink>
          ))}
          <AriaButton className={navExtra} onPress={login("tenant")}>
            Tenant login
          </AriaButton>
          <AriaButton className={navExtra} onPress={login("owner")}>
            Owner login
          </AriaButton>
          <AriaLink className={`nav-extra ${navLink} hidden`} href="/vendors" onPress={(e) => navPress(e, true)}>
            Vendors
          </AriaLink>
        </nav>
        <div className="header-actions flex items-center gap-[4px]">
          <LinkButton
            href="#contact"
            size="sm"
            trackCta
            className="max-[561px]:whitespace-nowrap max-[401px]:px-[10px] max-[361px]:text-[0.9rem]"
          >
            Get started
          </LinkButton>
          <AriaButton
            id="menu-btn"
            className="menu-btn hidden min-h-[40px] cursor-pointer items-center gap-[8px] rounded-[8px] border-[1.5px] border-solid border-night-line bg-transparent px-[12px] py-[8px] font-sans text-[0.95rem] leading-none font-semibold text-night-ink max-[1001px]:inline-flex max-[401px]:px-[9px]"
            aria-expanded={open}
            aria-controls="main-nav"
            aria-label="Menu"
            onPress={() => setOpen((o) => !o)}
          >
            <svg className="menu-icon hidden max-[401px]:block" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
            <span className="menu-text max-[401px]:hidden">Menu</span>
          </AriaButton>
        </div>
      </div>
    </header>
  );
}
