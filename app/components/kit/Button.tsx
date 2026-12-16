// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React, { type Ref } from "react";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import { Button as RACButton, type ButtonProps as RACButtonProps } from "react-aria-components/Button";
import { tv, type VariantProps } from "tailwind-variants";
import { Icon } from "../Icon";
import { focusRing } from "./utils";

/** lamp: amber call to action. ghost: outlined, for night (navy) backgrounds. follow: outlined, for a page surface
 *  that follows the device (ink on daylight, the ghost look on night). quiet: outlined, for daylight backgrounds and
 *  the form cards. text: no outline (the kit's "quiet"). destructive: red. */
export type ButtonVariant = "lamp" | "ghost" | "follow" | "quiet" | "text" | "destructive";
/** md: the standard 48px button. sm: the 44px one in the header ("Get started"). icon: a 44px square for one icon. */
export type ButtonSize = "md" | "sm" | "icon";

/** The button look, for a React Aria Button or Link (the kit's `button`). Every size is at least 44px tall, the
 *  phone tap-target minimum. Hover and pressed are the React Aria states (`hovered:`, `pressed:`), which
 *  leave a disabled button alone. */
export const buttonStyles = tv({
  extend: focusRing,
  base: "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 box-border rounded-lg border-2 border-solid font-sans font-semibold leading-tight text-center no-underline transition [-webkit-tap-highlight-color:transparent]",
  variants: {
    variant: {
      lamp: "btn-lamp border-transparent bg-lamp text-lamp-ink hovered:bg-lamp-hover pressed:bg-lamp pressed:brightness-90",
      ghost: "btn-ghost border-night-ink/35 bg-transparent text-night-ink hovered:border-night-ink hovered:bg-night-ink/10 pressed:bg-night-ink/20",
      follow: "btn-ghost border-ink/35 bg-transparent text-ink hovered:border-ink hovered:bg-ink/10 pressed:bg-ink/20 dark:border-night-ink/35 dark:text-night-ink dark:hovered:border-night-ink dark:hovered:bg-night-ink/10 dark:pressed:bg-night-ink/20",
      quiet: "btn-quiet border-control bg-transparent text-ink hovered:border-ink hovered:bg-tint pressed:bg-line",
      text: "border-transparent bg-transparent text-ink hovered:bg-tint pressed:bg-line",
      destructive: "border-transparent bg-over text-card hovered:bg-over/90 pressed:bg-over pressed:brightness-90",
    },
    size: {
      md: "min-h-12 px-5 py-3 text-base",
      sm: "btn-sm min-h-11 px-4 py-2 text-sm",
      icon: "size-11 p-0 text-base",
    },
    isDisabled: {
      true: "cursor-default opacity-60",
    },
  },
  defaultVariants: {
    variant: "lamp",
    size: "md",
  },
});

export interface ButtonProps extends RACButtonProps, Pick<VariantProps<typeof buttonStyles>, "variant" | "size"> {
  ref?: Ref<HTMLButtonElement>;
}

export function Button({ variant, size, ref, ...props }: ButtonProps) {
  return (
    <RACButton
      {...props}
      ref={ref}
      className={composeRenderProps(props.className, (className, renderProps) =>
        buttonStyles({ ...renderProps, variant, size, className: `btn ${className ?? ""}` }),
      )}
    >
      {composeRenderProps(props.children, (children, { isPending }) => (
        <>
          {isPending ? <span className="opacity-0">{children}</span> : children}
          {isPending && (
            <span aria-hidden className="absolute inset-0 flex items-center justify-center text-current">
              <Icon name="spinner" size={20} className="animate-spin" />
            </span>
          )}
        </>
      ))}
    </RACButton>
  );
}
