// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React, { type ReactNode } from "react";
import {
  CheckboxField,
  CheckboxButton,
  type CheckboxFieldProps,
  type ValidationResult,
} from "react-aria-components/Checkbox";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import { tv } from "tailwind-variants";
import { Icon } from "../Icon";
import { focusRing } from "./utils";
import { Description, FieldError } from "./Field";

const checkboxStyles = tv({
  base: "group relative flex min-h-11 cursor-pointer items-center gap-2 font-sans text-base transition [-webkit-tap-highlight-color:transparent]",
  variants: {
    isDisabled: {
      false: "text-ink",
      true: "cursor-default text-muted opacity-60 forced-colors:text-[GrayText]",
    },
  },
});

/** The square mark: a muted-edged box, filled lamp amber with a lamp-ink tick when chosen. */
const boxStyles = tv({
  extend: focusRing,
  base: "box-border flex size-5 shrink-0 items-center justify-center rounded-sm border-2 transition",
  variants: {
    isSelected: {
      false: "border-muted bg-paper group-pressed:border-ink",
      true: "border-lamp bg-lamp text-lamp-ink forced-colors:border-[Highlight]! forced-colors:bg-[Highlight]!",
    },
    isInvalid: {
      true: "border-over group-pressed:border-over forced-colors:border-[Mark]!",
    },
    isDisabled: {
      true: "border-line forced-colors:border-[GrayText]!",
    },
  },
});

interface CheckboxProps extends CheckboxFieldProps {
  children?: React.ReactNode;
  description?: ReactNode;
  errorMessage?: string | ((validation: ValidationResult) => string);
}

export function Checkbox(props: CheckboxProps) {
  return (
    <CheckboxField {...props} className="group flex flex-col gap-1">
      <CheckboxButton
        className={composeRenderProps(props.className, (className, renderProps) => checkboxStyles({ ...renderProps, className }))}
      >
        {composeRenderProps(props.children, (children, { isSelected, isIndeterminate, ...renderProps }) => (
          <>
            <div className={boxStyles({ isSelected: isSelected || isIndeterminate, ...renderProps })}>
              {isIndeterminate ? <Icon name="minus" size={16} /> : isSelected ? <Icon name="check" size={16} /> : null}
            </div>
            {children}
          </>
        ))}
      </CheckboxButton>
      {props.description && <Description className="ms-7">{props.description}</Description>}
      <FieldError className="ms-7">{props.errorMessage}</FieldError>
    </CheckboxField>
  );
}
