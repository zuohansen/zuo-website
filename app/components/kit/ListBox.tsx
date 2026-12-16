// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React from "react";
import {
  ListBox as AriaListBox,
  ListBoxItem as AriaListBoxItem,
  ListBoxSection,
  Header,
  Collection,
  type ListBoxProps as AriaListBoxProps,
  type ListBoxItemProps,
  type ListBoxSectionProps,
} from "react-aria-components/ListBox";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import { tv } from "tailwind-variants";
import { Icon } from "../Icon";
import { composeTailwindRenderProps, focusRing } from "./utils";

interface ListBoxProps<T> extends Omit<AriaListBoxProps<T>, "layout" | "orientation"> {}

export function ListBox<T>({ children, ...props }: ListBoxProps<T>) {
  return (
    <AriaListBox
      {...props}
      className={composeTailwindRenderProps(
        props.className,
        "w-full rounded-lg border border-line bg-card p-1 font-sans text-ink outline-0",
      )}
    >
      {children}
    </AriaListBox>
  );
}

export const itemStyles = tv({
  extend: focusRing,
  base: "group relative flex cursor-pointer select-none items-center gap-2 rounded-md px-3 py-2 text-base forced-color-adjust-none",
  variants: {
    isSelected: {
      false: "text-ink hovered:bg-tint pressed:bg-line -outline-offset-2",
      true: "bg-tint font-semibold text-ink -outline-offset-2 forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]",
    },
    isDisabled: {
      true: "cursor-default text-muted opacity-60 forced-colors:text-[GrayText]",
    },
  },
});

export function ListBoxItem(props: ListBoxItemProps) {
  const textValue = props.textValue || (typeof props.children === "string" ? props.children : undefined);
  return (
    <AriaListBoxItem
      {...props}
      textValue={textValue}
      className={composeRenderProps(props.className, (className, renderProps) => itemStyles({ ...renderProps, className }))}
    />
  );
}

/** A choice in a Select's pop-up: 44px tall, the chosen one in semibold with a check, focus (keyboard or pointer
 *  over) in the tint colour. */
export const dropdownItemStyles = tv({
  base: "group flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-md px-3 py-2 text-base text-ink no-underline outline outline-0 forced-color-adjust-none [&[href]]:cursor-pointer [-webkit-tap-highlight-color:transparent]",
  variants: {
    isDisabled: {
      true: "cursor-default opacity-60 forced-colors:text-[GrayText]",
    },
    isPressed: {
      true: "bg-line",
    },
    isFocused: {
      true: "bg-tint forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]",
    },
  },
});

export function DropdownItem(props: ListBoxItemProps) {
  const textValue = props.textValue || (typeof props.children === "string" ? props.children : undefined);
  return (
    <AriaListBoxItem
      {...props}
      textValue={textValue}
      className={composeRenderProps(props.className, (className, renderProps) => dropdownItemStyles({ ...renderProps, className }))}
    >
      {composeRenderProps(props.children, (children, { isSelected }) => (
        <>
          <span className="flex flex-1 items-center gap-2 truncate font-normal group-selected:font-semibold">{children}</span>
          <span className="flex w-5 items-center">{isSelected && <Icon name="check" size={16} />}</span>
        </>
      ))}
    </AriaListBoxItem>
  );
}

export interface DropdownSectionProps<T> extends ListBoxSectionProps<T> {
  title?: string;
  items?: any;
}

export function DropdownSection<T>(props: DropdownSectionProps<T>) {
  return (
    <ListBoxSection className="after:block after:h-1 after:content-[''] last:after:hidden">
      <Header className="sticky top-0 z-10 truncate border-y border-line bg-tint px-3 py-1 text-sm font-semibold text-muted [&+*]:mt-1">
        {props.title}
      </Header>
      <Collection items={props.items}>{props.children}</Collection>
    </ListBoxSection>
  );
}
