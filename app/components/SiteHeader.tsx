import { useEffect, useState, type KeyboardEvent } from "react";
import { type PressEvent } from "react-aria-components";
import { BrandMark, BrandName } from "./Brand";
import { LinkButton } from "./Button";
import { Icon } from "./Icon";
import { Button as KitButton } from "./kit/Button";
import { Link } from "./kit/Link";
import { Menu, MenuItem, MenuTrigger } from "./kit/Menu";
import { LanguageLinks, LanguageSwitch } from "./LanguageSwitch";
import { trackCta, trackCtaClick } from "./cta";
import { wrapClass } from "./Wrap";
import { localizedPath, useLocale } from "../i18n/locale";
import { useT } from "../i18n/useT";

// Screen widths are Tailwind's: the full nav shows from lg (1024px up), and the phone Menu below it. The header
// row is a container, so the brand mark can hide on a very narrow phone (the row under 20rem) without a custom width.

const brandLink =
  "brand mr-auto inline-flex min-h-11 min-w-0 items-center gap-2 text-night-ink no-underline";
const headerRow = `wrap ${wrapClass} @container header-inner relative flex min-h-(--header-h) items-center gap-x-5 gap-y-2 max-sm:gap-2 max-sm:pl-3 max-sm:pr-3`;
const headerBox = "site-header z-30 border-b border-night-line bg-night text-night-ink sticky";

/** The simpler header on /vendors, /vendors/sign-in and /vendors/account: the brand, linking home. `languageSwitch`
 *  adds the language switch at the right end; only the page-not-found page, which is translated, asks for it. */
export function SimpleHeader({ languageSwitch = false }: { languageSwitch?: boolean }) {
  const t = useT();
  const locale = useLocale();
  return (
    <header className={`${headerBox} top-[env(safe-area-inset-top,0px)]`}>
      <div className={headerRow}>
        <Link variant="plain" className={brandLink} href={localizedPath("/", locale)} aria-label={t.header.homeLabel}>
          <BrandMark />
          <BrandName />
        </Link>
        {languageSwitch ? <LanguageSwitch /> : null}
      </div>
    </header>
  );
}

// ---------- The home page header ----------

const SECTIONS = [
  ["#problems", "problems"],
  ["#how", "how"],
  ["#pricing", "pricing"],
  ["#about", "about"],
] as const;

// Section links: muted, with an amber underline on the current section; in the phone menu, full-width 44px rows.
const navLink =
  "font-sans text-base leading-tight font-medium text-night-muted no-underline rounded-md px-3 py-2.5 min-h-11 inline-flex items-center hovered:bg-night-ink/10 hovered:text-night-ink pressed:bg-night-ink/20 aria-[current=true]:text-night-ink aria-[current=true]:shadow-[inset_0_-2px_0_var(--lamp)] max-lg:flex max-lg:rounded-none max-lg:border-b max-lg:border-night-line max-lg:px-0.5 max-lg:py-3.5 max-lg:text-left max-lg:text-lg max-lg:aria-[current=true]:text-lamp max-lg:aria-[current=true]:shadow-none";
// The phone menu's extra rows (the Sign in group and For vendors), shown below 1024px only. They share the section
// links' look; on a wide screen "Sign in" is a menu button in the header row and vendors are linked from the footer.
const navExtra = `${navLink} lg:hidden`;

// The two sign-in pages: the same links in the header's Sign in menu and in the phone menu. The second item is the
// label's key in the messages; the English label is what analytics records, in every language.
const SIGN_IN = [
  ["/owners", "ownerSignIn", "Owner sign-in"],
  ["/tenants", "tenantSignIn", "Tenant sign-in"],
] as const;

/** The home page header: one sticky row with the brand, the section nav, a "Sign in" menu (Owner sign-in, Tenant
 *  sign-in), "Get started" and, below 1024px wide, the Menu button. On a phone the Menu holds the sections, a Sign in
 *  group and a For vendors link.
 *  It tracks its own clicks (`cta_clicked`, place "header") and highlights the section in view: it watches every
 *  `main > section[id]` on the page. */
export function HomeHeader() {
  const t = useT();
  const locale = useLocale();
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
  const navPress = (e: PressEvent, tracked = false, english?: string) => {
    setOpen(false);
    if (tracked) trackCtaClick(e.target, undefined, english);
  };

  // Escape closes the open menu and puts focus back on the Menu button.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      setOpen(false);
      document.getElementById("menu-btn")?.focus();
    }
  };

  return (
    <header onKeyDown={onKeyDown} className={`${headerBox} top-[env(safe-area-inset-top,0px)]`}>
      <div className={headerRow}>
        <Link variant="plain" className={brandLink} href="#home" aria-label={t.header.backToTopLabel}>
          <BrandMark />
          <BrandName />
        </Link>
        <nav
          id="main-nav"
          aria-label={t.header.sectionsLabel}
          className={`main-nav ${open ? "open max-lg:flex" : "max-lg:hidden"} items-center gap-0.5 lg:flex max-lg:absolute max-lg:top-full max-lg:right-0 max-lg:left-0 max-lg:flex-col max-lg:items-stretch max-lg:gap-2 max-lg:border-b max-lg:border-night-line max-lg:bg-night max-lg:pt-1 max-lg:pr-[max(1rem,env(safe-area-inset-right,0px))] max-lg:pb-4 max-lg:pl-[max(1rem,env(safe-area-inset-left,0px))]`}
        >
          {SECTIONS.map(([href, key]) => (
            <Link
              key={href}
              variant="plain"
              className={navLink}
              href={href}
              aria-current={current !== null && href === `#${current}` ? "true" : undefined}
              onPress={(e) => navPress(e)}
            >
              {t.header.sections[key]}
            </Link>
          ))}
          <div role="group" aria-labelledby="nav-sign-in" className="flex flex-col gap-2 lg:hidden">
            <span id="nav-sign-in" className="px-0.5 pt-2 text-sm font-semibold text-night-muted">
              {t.header.signIn}
            </span>
            {SIGN_IN.map(([href, key, english]) => (
              <Link key={href} variant="plain" className={navExtra} href={localizedPath(href, locale)} onPress={(e) => navPress(e, true, english)}>
                {t.header[key]}
              </Link>
            ))}
          </div>
          <Link variant="plain" className={navExtra} href={localizedPath("/vendors", locale)} onPress={(e) => navPress(e, true, "For vendors")}>
            {t.header.forVendors}
          </Link>
          <div role="group" aria-labelledby="nav-language" className="flex flex-col gap-2 lg:hidden">
            <span id="nav-language" className="px-0.5 pt-2 text-sm font-semibold text-night-muted">
              {t.language.label}
            </span>
            <LanguageLinks linkClass={navExtra} />
          </div>
        </nav>
        <div className="header-actions flex items-center gap-2">
          <LanguageSwitch className="max-lg:hidden" />
          <MenuTrigger placement="bottom end" onOpenChange={(isOpen) => isOpen && trackCta("Sign in", "header")}>
            <KitButton variant="ghost" size="sm" className="whitespace-nowrap max-lg:hidden">
              {t.header.signIn}
              <Icon name="chevron-down" size={16} />
            </KitButton>
            <Menu aria-label={t.header.signIn} onAction={(key) => trackCta(String(SIGN_IN.find(([href]) => href === key)?.[2]), "header")}>
              {SIGN_IN.map(([href, key]) => (
                <MenuItem key={href} id={href} href={localizedPath(href, locale)}>
                  {t.header[key]}
                </MenuItem>
              ))}
            </Menu>
          </MenuTrigger>
          <LinkButton href="#contact" size="sm" trackCta="Get started" className="whitespace-nowrap max-sm:px-3">
            {t.header.getStarted}
          </LinkButton>
          <KitButton
            id="menu-btn"
            variant="ghost"
            size="sm"
            className="menu-btn border-night-line lg:hidden max-sm:w-11 max-sm:px-0"
            aria-expanded={open}
            aria-controls="main-nav"
            aria-label={t.header.menu}
            onPress={() => setOpen((o) => !o)}
          >
            <Icon name="menu" size={20} className="menu-icon" />
            <span className="menu-text max-sm:hidden">{t.header.menu}</span>
          </KitButton>
        </div>
      </div>
    </header>
  );
}
