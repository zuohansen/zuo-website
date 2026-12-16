// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import { Popover as AriaPopover, type PopoverProps as AriaPopoverProps } from "react-aria-components/Popover";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import React from "react";
import { tv } from "tailwind-variants";

export interface PopoverProps extends Omit<AriaPopoverProps, "children"> {
  children: React.ReactNode;
}

// The open and close fades are two small keyframes in app.css (the kit used the tw-animate-css package).
const styles = tv({
  base: "overflow-auto rounded-lg border border-line bg-card font-sans text-ink shadow-lg outline-0",
  variants: {
    isEntering: { true: "animate-kit-in" },
    isExiting: { true: "animate-kit-out" },
  },
});

export function Popover({ children, className, ...props }: PopoverProps) {
  return (
    <AriaPopover
      offset={8}
      {...props}
      className={composeRenderProps(className, (className, renderProps) => styles({ ...renderProps, className }))}
    >
      {children}
    </AriaPopover>
  );
}
