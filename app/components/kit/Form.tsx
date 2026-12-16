// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React from "react";
import { type FormProps, Form as RACForm } from "react-aria-components/Form";
import { twMerge } from "./utils";

export function Form(props: FormProps) {
  return <RACForm {...props} className={twMerge("flex flex-col gap-6", props.className)} />;
}
