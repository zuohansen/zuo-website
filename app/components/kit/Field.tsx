// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React, { type Ref } from "react";
import { type FieldErrorProps, FieldError as RACFieldError } from "react-aria-components/FieldError";
import { Group, type GroupProps } from "react-aria-components/Group";
import { type InputProps, Input as RACInput } from "react-aria-components/Input";
import { type LabelProps, Label as RACLabel } from "react-aria-components/Label";
import { Text, type TextProps } from "react-aria-components/Text";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import { tv } from "tailwind-variants";
import { composeTailwindRenderProps, focusRing, twMerge } from "./utils";

/** The label above a control: 14px semibold, in the card's ink. */
export function Label(props: LabelProps) {
  return <RACLabel {...props} className={twMerge("w-fit font-sans text-sm font-semibold text-ink", props.className)} />;
}

/** Muted help text under a control. */
export function Description(props: TextProps) {
  return <Text {...props} slot="description" className={twMerge("text-sm text-muted", props.className)} />;
}

/** The red message under an invalid control. */
export function FieldError(props: FieldErrorProps) {
  return (
    <RACFieldError
      {...props}
      className={composeTailwindRenderProps(props.className, "err text-sm text-over text-pretty forced-colors:text-[Mark]")}
    />
  );
}

/** Border colours shared by every box a person types or picks in: line at rest, a darker line on hover, ink when
 *  focused, red when invalid. */
export const fieldBorderStyles = tv({
  base: "transition",
  variants: {
    isFocusWithin: {
      false: "border-control hovered:border-muted forced-colors:border-[ButtonBorder]",
      true: "border-ink forced-colors:border-[Highlight]",
    },
    isInvalid: {
      true: "border-over forced-colors:border-[Mark]",
    },
    isDisabled: {
      true: "border-line opacity-60 forced-colors:border-[GrayText]",
    },
  },
});

/** A bordered row holding an input and a button (the password box). Same 44px height as a plain input. */
export const fieldGroupStyles = tv({
  extend: focusRing,
  base: "group box-border flex min-h-11 items-center overflow-hidden rounded-lg border bg-paper transition forced-colors:bg-[Field]",
  variants: fieldBorderStyles.variants,
});

export function FieldGroup(props: GroupProps) {
  return (
    <Group
      {...props}
      className={composeRenderProps(props.className, (className, renderProps) =>
        fieldGroupStyles({ ...renderProps, className }),
      )}
    />
  );
}

/** The one text box look (input and text area): 44px tall, 16px text (phones don't zoom in), paper fill. */
export const inputStyles = tv({
  extend: focusRing,
  base: "box-border w-full min-w-0 rounded-lg border bg-paper px-3 py-2 font-sans text-base text-ink placeholder:text-muted transition [-webkit-tap-highlight-color:transparent]",
  variants: {
    isFocused: fieldBorderStyles.variants.isFocusWithin,
    isInvalid: fieldBorderStyles.variants.isInvalid,
    isDisabled: fieldBorderStyles.variants.isDisabled,
  },
});

/** An input inside a FieldGroup: no border or fill of its own. */
export function Input(props: InputProps & { ref?: Ref<HTMLInputElement> }) {
  return (
    <RACInput
      {...props}
      className={composeTailwindRenderProps(
        props.className,
        "min-h-11 min-w-0 flex-1 border-0 bg-transparent px-3 py-2 font-sans text-base text-ink outline outline-0 placeholder:text-muted disabled:opacity-60 [-webkit-tap-highlight-color:transparent]",
      )}
    />
  );
}
