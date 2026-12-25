import type { MouseEvent } from "react";
import { Button as RACButton } from "react-aria-components/Button";
import { useLocation } from "react-router";
import { Icon } from "./Icon";
import { Menu, MenuItem, MenuTrigger } from "./kit/Menu";
import {
  LANG_COOKIE,
  LOCALES,
  LOCALE_NAMES,
  LOCALE_SHORT,
  HTML_LANG,
  prefixPath,
  stripLocale,
  useLocale,
  type Locale,
} from "../i18n/locale";
import { useT } from "../i18n/useT";

// The language switch: three pieces that share one rule. It appears only where a translation exists: the home page
// and the page-not-found page. Choosing a language remembers it in the ph_lang cookie (one
// year, whole site) and loads the same page in that language, keeping the query and the #section. The Worker reads the
// cookie, so a visitor who chose Chinese is not sent back to English on the next visit.

/** Remember the choice. */
export function rememberLanguage(locale: Locale) {
  document.cookie = `${LANG_COOKIE}=${locale}; Max-Age=31536000; Path=/; SameSite=Lax`;
}

/** Remember the choice and load the same page in that language (a full page load). */
export function switchLanguage(locale: Locale) {
  rememberLanguage(locale);
  const { pathname, search, hash } = window.location;
  window.location.assign(prefixPath(stripLocale(pathname), locale) + search + hash);
}

/** The address of this page in each language, for the links. Only the path is known when the page is built, so the
 *  links hold the path; a click adds the query and #section the visitor has by then (see `onClick` below). */
export function useLanguageLinks() {
  const current = useLocale();
  const { pathname } = useLocation();
  const english = stripLocale(pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname);
  return LOCALES.map((locale) => ({
    locale,
    current: locale === current,
    name: LOCALE_NAMES[locale],
    lang: HTML_LANG[locale],
    href: prefixPath(english, locale),
    /** A plain click remembers the choice and reloads the same page in that language, query and #section kept.
     *  A new-tab click only remembers it and lets the link open. */
    onClick(e: MouseEvent) {
      rememberLanguage(locale);
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (locale !== current) switchLanguage(locale);
    },
  }));
}

// Quiet, like the header's section links: the muted text colour, no border or fill, a 44px tap target.
const triggerClass =
  "language-switch inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md border-0 bg-transparent px-2 font-sans text-sm leading-tight font-medium text-night-muted outline-0 hovered:bg-night-ink/10 hovered:text-night-ink pressed:bg-night-ink/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(color:--focus) [-webkit-tap-highlight-color:transparent]";

/** The header's language trigger: a globe and the current language's short label (EN, 中文, ES), opening a menu of
 *  the three languages, each written in its own language. `className` lets a header hide it on a phone. */
export function LanguageSwitch({ className = "" }: { className?: string }) {
  const t = useT();
  const locale = useLocale();
  return (
    <MenuTrigger placement="bottom end">
      <RACButton
        className={`${triggerClass} ${className}`}
        aria-label={t.language.current(LOCALE_SHORT[locale], LOCALE_NAMES[locale])}
      >
        <Icon name="globe" size={20} />
        <span lang={HTML_LANG[locale]} className="font-sans">
          {LOCALE_SHORT[locale]}
        </span>
      </RACButton>
      <Menu
        aria-label={t.language.label}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[locale]}
        onAction={(key) => switchLanguage(String(key) as Locale)}
      >
        {LOCALES.map((l) => (
          <MenuItem key={l} id={l} textValue={LOCALE_NAMES[l]}>
            <span lang={HTML_LANG[l]} className="font-sans">
              {LOCALE_NAMES[l]}
            </span>
          </MenuItem>
        ))}
      </Menu>
    </MenuTrigger>
  );
}

/** The three names as small links, for the footer and the phone menu. `linkClass` is the look of one link. */
export function LanguageLinks({ linkClass }: { linkClass: string }) {
  const links = useLanguageLinks();
  return (
    <>
      {links.map((l) => (
        <a
          key={l.locale}
          href={l.href}
          lang={l.lang}
          hrefLang={l.lang}
          aria-current={l.current ? "true" : undefined}
          className={`${linkClass} font-sans`}
          onClick={l.onClick}
        >
          {l.name}
        </a>
      ))}
    </>
  );
}
