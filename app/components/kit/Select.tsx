// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React, { type ReactNode, type Ref } from "react";
import {
  Select as AriaSelect,
  type SelectProps as AriaSelectProps,
  Button,
  ListBox,
  SelectValue,
  type ValidationResult,
} from "react-aria-components/Select";
import { tv } from "tailwind-variants";
import { Icon } from "../Icon";
import { Description, FieldError, Label } from "./Field";
import { DropdownItem, DropdownSection, type DropdownSectionProps } from "./ListBox";
import { Popover } from "./Popover";
import { composeTailwindRenderProps, focusRing } from "./utils";
import type { ListBoxItemProps } from "react-aria-components/ListBox";

/** The Select's button: the same box as a text field (44px, paper fill, line border), with a chevron. */
const styles = tv({
  extend: focusRing,
  base: "box-border flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-paper px-3 py-2 text-start font-sans text-base text-ink transition [-webkit-tap-highlight-color:transparent]",
  variants: {
    isDisabled: {
      false: "border-control hovered:border-muted pressed:bg-tint group-invalid:border-over forced-colors:group-invalid:outline-[Mark]",
      true: "border-line opacity-60 cursor-default forced-colors:text-[GrayText]",
    },
    isOpen: {
      true: "border-ink",
    },
  },
});

export interface SelectProps<T extends object, M extends "single" | "multiple" = "single"> extends Omit<AriaSelectProps<T, M>, "children"> {
  label?: ReactNode;
  labelNote?: ReactNode;
  description?: ReactNode;
  errorMessage?: string | ((validation: ValidationResult) => string);
  items?: Iterable<T>;
  /** The trigger button, e.g. to focus the first field with an error. */
  buttonRef?: Ref<HTMLButtonElement>;
  children: React.ReactNode | ((item: T) => React.ReactNode);
}

export function Select<T extends object, M extends "single" | "multiple" = "single">({
  label,
  labelNote,
  description,
  errorMessage,
  children,
  items,
  buttonRef,
  ...props
}: SelectProps<T, M>) {
  return (
    <AriaSelect
      {...props}
      className={composeTailwindRenderProps(props.className, "field group relative grid min-w-0 grid-cols-1 content-start gap-1.5 font-sans")}
    >
      {label ? (
        <Label>
          {label}
          {labelNote ? (
            <>
              {" "}
              <span className="opt font-normal text-muted">{labelNote}</span>
            </>
          ) : null}
        </Label>
      ) : null}
      <Button ref={buttonRef} className={styles}>
        <SelectValue className="min-w-0 flex-1 truncate">
          {({ selectedText, defaultChildren }) => selectedText || defaultChildren}
        </SelectValue>
        <Icon name="chevron-down" size={16} className="text-muted group-disabled:opacity-60" />
      </Button>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
      <Popover className="min-w-(--trigger-width)">
        <ListBox items={items} className="box-border max-h-[inherit] overflow-auto border-0 p-1 outline-hidden">
          {children}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}

export function SelectItem(props: ListBoxItemProps) {
  return <DropdownItem {...props} />;
}

export function SelectSection<T>(props: DropdownSectionProps<T>) {
  return <DropdownSection {...props} />;
}
