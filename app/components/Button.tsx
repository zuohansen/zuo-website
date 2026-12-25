import {
  Link as AriaLink,
  type ButtonProps as AriaButtonProps,
  type LinkProps as AriaLinkProps,
} from "react-aria-components";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import { Button as KitButton, buttonStyles, type ButtonSize as KitSize, type ButtonVariant as KitVariant } from "./kit/Button";
import { trackCtaClick } from "./cta";

// The site's buttons, built on the React Aria starter kit's Button (components/kit/Button.tsx).

/** lamp: amber call to action. ghost: outlined, for night (navy) backgrounds. follow: outlined, for a page surface
 *  that follows the device (vendor and portal pages). quiet: outlined, for daylight backgrounds and the form cards. */
export type ButtonVariant = Extract<KitVariant, "lamp" | "ghost" | "follow" | "quiet">;
/** md: the standard 48px button. sm: the 44px one in the header ("Get started"). */
export type ButtonSize = Extract<KitSize, "md" | "sm">;

/** The button look as a class string, for a plain <a> or <button>. Keyboard focus shows through :focus-visible. */
export function buttonClass(variant: ButtonVariant = "lamp", size: ButtonSize = "md") {
  return `btn ${buttonStyles({ variant, size, className: "focus-visible:outline-2" })}`;
}

type Shared = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Extra Tailwind classes, e.g. "justify-self-start" (the old `.lead-form .btn`) or "w-full". */
  className?: string;
  /** Send the home page's `cta_clicked` event on press (label = the button's text, place = the nearest section id,
   *  "header", "footer" or dialog id). Use it on the home page only: the vendor pages never sent it. */
  /** true sends the visible text; a string sends that English label (use it on translated pages). */
  trackCta?: boolean | string;
  /** Overrides the `place` that `trackCta` sends, e.g. "login" for a button inside the React Aria log-in Modal. */
  ctaPlace?: string;
};

/** A React Aria Button with the site's button look. */
export function Button({
  variant,
  size,
  className = "",
  trackCta,
  ctaPlace,
  onPress,
  ...props
}: Omit<AriaButtonProps, "className"> & Shared) {
  return (
    <KitButton
      {...props}
      variant={variant}
      size={size}
      className={className}
      onPress={(e) => {
        if (trackCta) trackCtaClick(e.target, ctaPlace, typeof trackCta === "string" ? trackCta : undefined);
        onPress?.(e);
      }}
    />
  );
}

/** A React Aria Link (a plain <a href>, so a full page load or a jump to an #anchor) that looks like a button. */
export function LinkButton({
  variant,
  size,
  className = "",
  trackCta,
  ctaPlace,
  onPress,
  ...props
}: Omit<AriaLinkProps, "className"> & Shared & { href: string }) {
  return (
    <AriaLink
      {...props}
      className={composeRenderProps(className, (cls, renderProps) =>
        `btn ${buttonStyles({ ...renderProps, variant, size, className: cls })}`,
      )}
      onPress={(e) => {
        if (trackCta) trackCtaClick(e.target, ctaPlace, typeof trackCta === "string" ? trackCta : undefined);
        onPress?.(e);
      }}
    />
  );
}
