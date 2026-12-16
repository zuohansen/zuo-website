// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React from "react";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import { type DropZoneProps, DropZone as RACDropZone, Text } from "react-aria-components/DropZone";
import { tv } from "tailwind-variants";

/** A place to drop a file: dashed line border, card fill; amber outline when a file is over it. */
const dropZone = tv({
  base: "box-border flex min-h-24 w-full items-center justify-center rounded-lg border-2 border-dashed border-line bg-card p-8 text-center font-sans text-base text-ink text-balance transition",
  variants: {
    isFocusVisible: {
      true: "outline-2 -outline-offset-1 outline-lamp forced-colors:outline-[Highlight]",
    },
    isDropTarget: {
      true: "border-lamp bg-tint outline-2 -outline-offset-1 outline-lamp forced-colors:outline-[Highlight]",
    },
  },
});

export function DropZone(props: DropZoneProps) {
  return (
    <RACDropZone
      {...props}
      className={composeRenderProps(props.className, (className, renderProps) => dropZone({ ...renderProps, className }))}
    />
  );
}

export { Text };
