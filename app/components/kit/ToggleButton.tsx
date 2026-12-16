// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React from "react";
import { ToggleButton as RACToggleButton, type ToggleButtonProps } from "react-aria-components/ToggleButton";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import { tv } from "tailwind-variants";
import { focusRing } from "./utils";

/** A button that stays pressed (the portal's "Show" password button, the vendor time grid's cells). Off is the
 *  daylight outline button; on is lamp amber with lamp-ink text. */
export const toggleStyles = tv({
  extend: focusRing,
  base: "relative inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 box-border rounded-lg border-2 border-solid px-4 font-sans text-sm font-semibold text-center transition [-webkit-tap-highlight-color:transparent]",
  variants: {
    isSelected: {
      false: "border-line bg-transparent text-ink hovered:border-ink hovered:bg-tint pressed:bg-line",
      true: "border-lamp bg-lamp text-lamp-ink hovered:bg-lamp-hover pressed:brightness-90",
    },
    isDisabled: {
      true: "cursor-default opacity-60",
    },
  },
});

export function ToggleButton(props: ToggleButtonProps) {
  return (
    <RACToggleButton
      {...props}
      className={composeRenderProps(props.className, (className, renderProps) =>
        toggleStyles({ ...renderProps, className }),
      )}
    />
  );
}
