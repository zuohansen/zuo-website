import type { ReactNode } from "react";
import { SimpleHeader } from "./SiteHeader";
import { SiteFooter, type FooterVariant } from "./SiteFooter";
import { Wrap } from "./Wrap";

/** The surface colours of a band. night: navy in both modes (the home page's contact section). follow: the device's
 *  mode, a daylight page (paper, ink) in light mode and the night look in dark mode (the vendor and portal pages).
 *  Both set their own text colour and, through app.css, their own focus ring: ink on daylight, amber on night. */
export type SurfaceTone = "night" | "follow";
const SURFACE: Record<SurfaceTone, string> = {
  night: "bg-night text-night-ink",
  follow: "bg-paper text-ink dark:bg-night dark:text-night-ink",
};

/** Muted text on a "follow" surface: muted on daylight, night-muted on night. */
export const followMutedClass = "text-muted dark:text-night-muted";

/** The "contact" band: copy on the left, cards on the right (stacked on phones). Used on the home page's contact
 *  section too, where it stays night. */
export function NightSection({
  id,
  titleId,
  hidden,
  split = "md",
  tone = "night",
  className = "",
  children,
}: {
  id?: string;
  titleId: string;
  hidden?: boolean;
  /** The screen width where the two columns appear. */
  split?: "md" | "lg";
  tone?: SurfaceTone;
  className?: string;
  children: ReactNode;
}) {
  const cols = split === "lg" ? "lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]" : "md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]";
  return (
    <section
      id={id}
      hidden={hidden}
      aria-labelledby={titleId}
      className={`contact min-h-[calc(100vh-var(--header-h))] ${SURFACE[tone]} py-16 md:py-24 lg:py-28 ${className}`}
    >
      <Wrap className={`form-wrap grid grid-cols-1 items-start gap-8 md:gap-12 lg:gap-16 ${cols}`}>{children}</Wrap>
    </section>
  );
}

/** The night text column beside a card: night-muted paragraphs at 20px, amber links. "contact-copy" stays as a
 *  plain class because PostHog hides it from recordings. */
export const nightCopyClass =
  "contact-copy grid min-w-0 gap-4 [&>p]:text-xl [&>p]:leading-normal [&>p]:text-night-muted [&_a]:text-lamp";
/** The same column on a "follow" surface: muted paragraphs and ink links (underlined, like every link) on daylight,
 *  the night look in dark mode. Amber stays for actions and the brand. */
export const pageCopyClass =
  "contact-copy grid min-w-0 gap-4 [&>p]:text-xl [&>p]:leading-normal [&>p]:text-muted dark:[&>p]:text-night-muted [&_a]:text-ink dark:[&_a]:text-lamp";
/** The page's h1 in the copy column. */
export const nightH1Class = "text-h2 leading-tight";

/** The whole vendor and portal page: the simple header, <main>, one section that follows the device's light or dark
 *  mode, the footer. The header and footer stay navy in both modes. */
export function NightPage({
  titleId,
  sectionId,
  hidden,
  footer = "vendor-pages",
  analytics = true,
  mainProps,
  sectionClassName,
  after,
  children,
}: {
  titleId: string;
  /** The night section's id. */
  sectionId?: string;
  /** Hide the night section (the portal's signed-in view takes its place). */
  hidden?: boolean;
  footer?: FooterVariant;
  /** False on a page that loads no analytics: the footer leaves out its cookie line. */
  analytics?: boolean;
  /** Extra attributes on <main>, e.g. { "data-portal": "owner" }. */
  mainProps?: Record<string, string>;
  sectionClassName?: string;
  /** More of <main>, after the night section (the portal's signed-in home). */
  after?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <SimpleHeader />
      <main {...mainProps}>
        <NightSection id={sectionId} titleId={titleId} hidden={hidden} tone="follow" className={sectionClassName}>
          {children}
        </NightSection>
        {after}
      </main>
      <SiteFooter variant={footer} analytics={analytics} />
    </>
  );
}
