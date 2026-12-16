import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/** What a message says about itself. working: busy ("Signing in…"). success: it worked. error: it didn't. preview:
 *  a note about the page itself ("nothing is sent"). empty: there is nothing to show yet. */
export type StatusKind = "working" | "success" | "error" | "preview" | "empty";

const LOOK: Record<StatusKind, { icon: IconName; colours: string; iconColour?: string; spin?: boolean }> = {
  working: { icon: "spinner", colours: "bg-tint text-muted", spin: true },
  // Green text on the green wash measures 4.43:1 in light mode, under the 4.5:1 minimum, so the words are in ink and
  // only the icon is green.
  success: { icon: "circle-check", colours: "bg-save-wash text-ink", iconColour: "text-save" },
  error: { icon: "circle-alert", colours: "bg-over-wash text-over" },
  preview: { icon: "info", colours: "bg-tint text-muted" },
  empty: { icon: "info", colours: "bg-tint text-muted" },
};

/** One look for every message on the site: a tinted box, a 16px icon and 14px text. Announced politely to screen
 *  readers. With no children it takes a line of height and shows nothing, so the page doesn't jump when a message
 *  arrives (the old FormStatus did the same). `compact` drops that reserved line. */
export function StatusMessage({
  kind,
  id,
  compact,
  className = "",
  children,
}: {
  kind: StatusKind;
  id?: string;
  compact?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const look = LOOK[kind];
  const has = children !== undefined && children !== null && children !== false && children !== "";
  return (
    <p
      id={id}
      role="status"
      aria-live="polite"
      data-kind={kind}
      className={`status-message flex items-start gap-2 rounded-lg text-sm ${has ? `${look.colours} px-3 py-2 font-semibold` : compact ? "" : "min-h-6"} ${className}`}
    >
      {has ? <Icon name={look.icon} size={16} className={`mt-0.5 ${look.iconColour ?? ""} ${look.spin ? "animate-spin" : ""}`} /> : null}
      {has ? <span className="min-w-0">{children}</span> : null}
    </p>
  );
}
