import type { ElementType, ReactNode } from "react";

/** card: the white (dark: navy) card forms and results sit on. panel: tinted, for a side note or summary beside a
 *  card. empty: dashed outline, for "nothing here yet". */
export type CardKind = "card" | "panel" | "empty";

const KINDS: Record<CardKind, string> = {
  card: "bg-card",
  panel: "border border-line bg-tint",
  empty: "border border-dashed border-line bg-card",
};

/** The card box: rounded-2xl, 20px padding on phones and 32px from md, 16px between rows, every colour a site token. */
export const cardBoxClass = "grid min-w-0 gap-4 rounded-2xl p-5 text-ink md:p-8";
/** Every card title on the site: 24px, tight. */
export const cardTitleClass = "text-2xl leading-tight";
/** The old `formCardClass`: the plain card, for a <form> that adds its own classes (`lead-form` and so on). */
export const formCardClass = `${cardBoxClass} ${KINDS.card}`;

export function Card({
  kind = "card",
  as: Tag = "div",
  title,
  titleId,
  className = "",
  children,
  ...rest
}: {
  kind?: CardKind;
  as?: ElementType;
  /** The card's heading (an h2). */
  title?: ReactNode;
  titleId?: string;
  className?: string;
  children?: ReactNode;
  [attr: string]: unknown;
}) {
  return (
    <Tag {...rest} className={`card-box ${cardBoxClass} ${KINDS[kind]} ${kind === "empty" ? "[&_p]:text-muted" : ""} ${className}`}>
      {title ? (
        <h2 id={titleId} className={cardTitleClass}>
          {title}
        </h2>
      ) : null}
      {children}
    </Tag>
  );
}
