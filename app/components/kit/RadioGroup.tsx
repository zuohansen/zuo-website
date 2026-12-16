// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React, { type ReactNode } from "react";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import {
  RadioField,
  RadioButton,
  RadioGroup as RACRadioGroup,
  type RadioGroupProps as RACRadioGroupProps,
  type RadioFieldProps,
  type ValidationResult,
} from "react-aria-components/RadioGroup";
import { tv } from "tailwind-variants";
import { Description, FieldError, Label } from "./Field";
import { composeTailwindRenderProps, focusRing } from "./utils";

export interface RadioGroupProps extends Omit<RACRadioGroupProps, "children"> {
  label?: ReactNode;
  children?: ReactNode;
  description?: ReactNode;
  errorMessage?: string | ((validation: ValidationResult) => string);
}

export function RadioGroup(props: RadioGroupProps) {
  return (
    <RACRadioGroup {...props} className={composeTailwindRenderProps(props.className, "group flex flex-col gap-2 font-sans")}>
      <Label>{props.label}</Label>
      <div className="flex gap-2 group-orientation-horizontal:gap-4 group-orientation-vertical:flex-col">{props.children}</div>
      {props.description && <Description>{props.description}</Description>}
      <FieldError>{props.errorMessage}</FieldError>
    </RACRadioGroup>
  );
}

/** The round mark: muted ring; when chosen, a thick lamp amber ring round a lamp-ink dot. */
const styles = tv({
  extend: focusRing,
  base: "box-border size-5 shrink-0 rounded-full border-2 bg-paper transition-all",
  variants: {
    isSelected: {
      false: "border-muted group-pressed:border-ink",
      true: "border-4 border-lamp bg-lamp-ink group-pressed:border-lamp forced-colors:border-[Highlight]!",
    },
    isInvalid: {
      true: "border-over group-pressed:border-over forced-colors:border-[Mark]!",
    },
    isDisabled: {
      true: "border-line forced-colors:border-[GrayText]!",
    },
  },
});

export interface RadioProps extends RadioFieldProps {
  description?: ReactNode;
}

export function Radio(props: RadioProps) {
  return (
    <RadioField {...props} className="group flex flex-col gap-1">
      <RadioButton
        className={composeTailwindRenderProps(
          props.className,
          "group relative flex min-h-11 cursor-pointer items-center gap-2 text-base text-ink transition disabled:cursor-default disabled:opacity-60 forced-colors:disabled:text-[GrayText] [-webkit-tap-highlight-color:transparent]",
        )}
      >
        {composeRenderProps(props.children, (children, renderProps) => (
          <>
            <div className={styles(renderProps)} />
            {children}
          </>
        ))}
      </RadioButton>
      {props.description && <Description className="ms-7">{props.description}</Description>}
    </RadioField>
  );
}
