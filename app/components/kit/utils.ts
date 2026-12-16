// From the Adobe React Aria Tailwind starter kit src/utils.ts (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
// Changes: the focus ring is the site's lamp amber; twMerge comes from tailwind-variants (the kit's own import,
// tailwind-merge, is not installed).
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import { tv, twMerge } from "tailwind-variants";

export { twMerge };

/** The focus ring every control wears: 2px, in the surface's --focus colour (amber on night surfaces, ink on daylight in light mode; see app.css), 2px away, only for keyboard focus. */
export const focusRing = tv({
  base: "outline outline-(color:--focus) outline-offset-2 forced-colors:outline-[Highlight]",
  variants: {
    isFocusVisible: {
      false: "outline-0",
      true: "outline-2",
    },
  },
});

/** Adds `tw` classes in front of a page's own `className` (a string or a render-props function) and resolves clashes. */
export function composeTailwindRenderProps<T>(
  className: string | ((v: T) => string) | undefined,
  tw: string,
): string | ((v: T) => string) {
  return composeRenderProps(className, (className) => twMerge(tw, className));
}
