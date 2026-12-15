import {
  Button as AriaButton,
  Link as AriaLink,
  type ButtonProps as AriaButtonProps,
  type LinkProps as AriaLinkProps,
} from "react-aria-components";
import { trackCtaClick } from "./cta";

/** lamp: amber call to action. ghost: outlined, for night (navy) backgrounds. quiet: outlined, for daylight
 *  backgrounds and the form cards. */
export type ButtonVariant = "lamp" | "ghost" | "quiet";
/** md: the standard 48px button. sm: the 40px one in the header ("Get started"). */
export type ButtonSize = "md" | "sm";

const base =
  "inline-flex items-center justify-center rounded-[8px] border-[1.5px] border-solid font-sans font-[650] leading-[1.2] no-underline cursor-pointer transition-[background-color,border-color,color] duration-150 ease-[ease] motion-reduce:transition-none";
const sizes: Record<ButtonSize, string> = {
  md: "min-h-[48px] px-[22px] py-[12px] text-[1rem]",
  sm: "btn-sm min-h-[40px] px-[16px] py-[8px] text-[0.95rem]",
};
const variants: Record<ButtonVariant, string> = {
  lamp: "btn-lamp border-transparent bg-lamp text-lamp-ink hover:bg-lamp-hover",
  ghost: "btn-ghost border-night-ink/35 bg-transparent text-night-ink hover:border-night-ink",
  quiet: "btn-quiet border-line bg-transparent text-ink hover:border-ink",
};

/** The old `btn btn-<variant> [btn-sm]` look as Tailwind classes (the old names stay as plain marker classes). */
export function buttonClass(variant: ButtonVariant = "lamp", size: ButtonSize = "md") {
  return `btn ${base} ${sizes[size]} ${variants[variant]}`;
}

type Shared = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Extra Tailwind classes, e.g. "justify-self-start" (the old `.lead-form .btn`) or "w-full". */
  className?: string;
  /** Send the home page's `cta_clicked` event on press (label = the button's text, place = the nearest section id,
   *  "header", "footer" or dialog id). Use it on the home page only: the vendor pages never sent it. */
  trackCta?: boolean;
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
    <AriaButton
      {...props}
      className={`${buttonClass(variant, size)} ${className}`}
      onPress={(e) => {
        if (trackCta) trackCtaClick(e.target, ctaPlace);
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
      className={`${buttonClass(variant, size)} ${className}`}
      onPress={(e) => {
        if (trackCta) trackCtaClick(e.target, ctaPlace);
        onPress?.(e);
      }}
    />
  );
}
