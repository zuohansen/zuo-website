// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React from "react";
import {
  Slider as AriaSlider,
  type SliderProps as AriaSliderProps,
  SliderOutput,
  SliderThumb,
  SliderTrack,
  SliderFill,
} from "react-aria-components/Slider";
import { tv } from "tailwind-variants";
import { Label } from "./Field";
import { composeTailwindRenderProps, focusRing } from "./utils";

const trackStyles = tv({
  base: "relative rounded-full",
  variants: {
    orientation: {
      horizontal: "h-1.5 w-full",
      vertical: "mx-auto h-full w-1.5",
    },
    isDisabled: {
      false: "bg-line forced-colors:bg-[ButtonBorder]",
      true: "bg-line opacity-60 forced-colors:bg-[ButtonBorder]",
    },
  },
});

const fillStyles = tv({
  base: "rounded-full",
  variants: {
    isDisabled: {
      false: "bg-lamp forced-colors:bg-[Highlight]",
      true: "bg-muted forced-colors:bg-[GrayText]",
    },
  },
});

const thumbStyles = tv({
  extend: focusRing,
  base: "size-6 rounded-full border-2 border-lamp bg-card group-orientation-horizontal:mt-5 group-orientation-vertical:ml-2.5",
  variants: {
    isDragging: {
      true: "bg-lamp forced-colors:bg-[ButtonBorder]",
    },
    isDisabled: {
      true: "border-line forced-colors:border-[GrayText]",
    },
  },
});

export interface SliderProps<T> extends AriaSliderProps<T> {
  /** Label for the slider. */
  label?: string;
  /** Show the current value beside the label (the kit's output). Off by default. */
  showOutput?: boolean;
  /** Aria labels for each thumb. */
  thumbLabels?: string[];
  /** The offset from which to start the fill. @default 0 */
  fillOffset?: number;
}

export function Slider<T extends number | number[]>({ label, showOutput, thumbLabels, fillOffset, ...props }: SliderProps<T>) {
  return (
    <AriaSlider
      {...props}
      className={composeTailwindRenderProps(
        props.className,
        "grid-cols-[1fr_auto] flex-col items-center gap-2 font-sans orientation-horizontal:grid orientation-horizontal:w-64 orientation-horizontal:max-w-full orientation-vertical:flex",
      )}
    >
      {label ? <Label>{label}</Label> : null}
      {showOutput ? <SliderOutput className="col-start-2 text-sm text-muted orientation-vertical:hidden" /> : null}
      <SliderTrack className="group col-span-2 flex min-h-11 items-center orientation-vertical:h-40 orientation-vertical:w-11">
        {({ state, ...renderProps }) => (
          <>
            <div className={trackStyles(renderProps)}>
              <SliderFill offset={fillOffset} className={fillStyles(renderProps)} />
            </div>
            {state.values.map((_, i) => (
              <SliderThumb key={i} index={i} aria-label={thumbLabels?.[i]} className={thumbStyles} />
            ))}
          </>
        )}
      </SliderTrack>
    </AriaSlider>
  );
}
