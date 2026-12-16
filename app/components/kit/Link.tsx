// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React from "react";
import { Link as AriaLink, type LinkProps as AriaLinkProps } from "react-aria-components/Link";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import { tv } from "tailwind-variants";
import { focusRing } from "./utils";

export interface LinkProps extends AriaLinkProps {
  /** inherit: the surrounding colour, underlined (the site's default link). plain: same colour, no underline.
   *  lamp: amber, for night backgrounds. */
  variant?: "inherit" | "plain" | "lamp";
}

export const linkStyles = tv({
  extend: focusRing,
  base: "cursor-pointer rounded-sm transition [-webkit-tap-highlight-color:transparent] disabled:cursor-default",
  variants: {
    variant: {
      inherit: "underline underline-offset-4 decoration-current/60 hovered:decoration-current pressed:opacity-80",
      plain: "no-underline",
      lamp: "text-lamp no-underline hovered:text-lamp-hover hovered:underline pressed:opacity-80",
    },
  },
  defaultVariants: {
    variant: "inherit",
  },
});

export function Link({ variant, ...props }: LinkProps) {
  return (
    <AriaLink
      {...props}
      className={composeRenderProps(props.className, (className, renderProps) =>
        linkStyles({ ...renderProps, variant, className }),
      )}
    />
  );
}
