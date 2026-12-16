// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React from "react";
import { type DialogProps, Dialog as RACDialog, Heading } from "react-aria-components/Dialog";
import { twMerge } from "./utils";

export function Dialog(props: DialogProps) {
  return (
    <RACDialog
      {...props}
      className={twMerge("relative box-border max-h-[inherit] overflow-auto p-6 outline outline-0 [[data-placement]>&]:p-4", props.className)}
    />
  );
}

export { Heading };
