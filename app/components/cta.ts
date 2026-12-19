import { track } from "../lib/analytics";

/** The home page's `cta_clicked` event, exactly as the old page sent it: the clicked element's text (spaces squeezed,
 *  at most 60 characters) and where it sits: the nearest section's id, or "header", "footer", or the dialog's id.
 *  Pass `place` when the element isn't inside one of those in the DOM (a React Aria Modal renders a div, not <dialog>). */
export function trackCtaClick(el: Element, place?: string, label?: string) {
  const holder = el.closest("section[id], header, footer, dialog");
  // On the Chinese and Spanish pages the visible text is translated; `label` carries the English words, so the
  // event's label stays the same in every language (the language itself is PostHog's "language" property).
  trackCta(label ?? el.textContent ?? "", place ?? (holder ? holder.id || holder.tagName.toLowerCase() : "page"));
}

/** The same event for a control with no element to read (a menu item): the label as shown, and the place. */
export function trackCta(label: string, place: string) {
  track("cta_clicked", { label: label.replace(/\s+/g, " ").trim().slice(0, 60), place });
}
