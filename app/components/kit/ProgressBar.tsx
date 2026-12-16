// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React from "react";
import { ProgressBar as AriaProgressBar, type ProgressBarProps as AriaProgressBarProps } from "react-aria-components/ProgressBar";
import { Label } from "./Field";
import { composeTailwindRenderProps } from "./utils";

export interface ProgressBarProps extends AriaProgressBarProps {
  label?: string;
}

export function ProgressBar({ label, ...props }: ProgressBarProps) {
  return (
    <AriaProgressBar
      {...props}
      className={composeTailwindRenderProps(props.className, "flex w-64 max-w-full flex-col gap-2 font-sans")}
    >
      {({ percentage, valueText, isIndeterminate }) => (
        <>
          <div className="flex justify-between gap-2">
            <Label>{label}</Label>
            <span className="text-sm text-muted">{valueText}</span>
          </div>
          <div className="relative h-2 max-w-full overflow-hidden rounded-full bg-line outline outline-1 -outline-offset-1 outline-transparent">
            <div
              className={`absolute top-0 h-full rounded-full bg-lamp forced-colors:bg-[Highlight] ${isIndeterminate ? "left-0 animate-kit-slide" : "left-0"}`}
              style={{ width: (isIndeterminate ? 40 : percentage) + "%" }}
            />
          </div>
        </>
      )}
    </AriaProgressBar>
  );
}
