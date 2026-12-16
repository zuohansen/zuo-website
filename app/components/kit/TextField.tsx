// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React, { type ReactNode, type Ref } from "react";
import {
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
  type ValidationResult,
} from "react-aria-components/TextField";
import { Input as RACInput, type InputProps } from "react-aria-components/Input";
import { TextArea as RACTextArea, type TextAreaProps } from "react-aria-components/TextArea";
import { Description, FieldError, FieldGroup, Input, Label, inputStyles } from "./Field";
import { composeTailwindRenderProps } from "./utils";

export interface TextFieldProps extends Omit<AriaTextFieldProps, "children"> {
  label?: ReactNode;
  /** Muted text after the label, e.g. "(optional)". */
  labelNote?: ReactNode;
  description?: ReactNode;
  errorMessage?: string | ((validation: ValidationResult) => string);
  /** A text area instead of a one-line input. */
  multiline?: boolean;
  /** Text before the input, inside the box (e.g. "$"). Decoration only: hidden from screen readers, so say what
   *  it means in the label. */
  prefix?: ReactNode;
  /** A control after the input, inside the same box (e.g. the password "Show" button). */
  endContent?: ReactNode;
  inputRef?: Ref<HTMLInputElement>;
  textAreaRef?: Ref<HTMLTextAreaElement>;
  /** Native attributes the field itself doesn't take (placeholder, spellCheck, rows, tabIndex...). */
  inputProps?: Omit<InputProps, "className" | "ref">;
  textAreaProps?: Omit<TextAreaProps, "className" | "ref">;
}

export function TextField({
  label,
  labelNote,
  description,
  errorMessage,
  multiline,
  prefix,
  endContent,
  inputRef,
  textAreaRef,
  inputProps,
  textAreaProps,
  ...props
}: TextFieldProps) {
  return (
    <AriaTextField
      {...props}
      className={composeTailwindRenderProps(props.className, "field grid min-w-0 grid-cols-1 content-start gap-1.5 font-sans")}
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
      {multiline ? (
        <RACTextArea
          {...textAreaProps}
          ref={textAreaRef}
          className={(renderProps) => inputStyles({ ...renderProps, className: "min-h-24 resize-y" })}
        />
      ) : prefix || endContent ? (
        <FieldGroup>
          {prefix ? (
            <span aria-hidden="true" className="pl-3 text-muted">
              {prefix}
            </span>
          ) : null}
          <Input {...inputProps} ref={inputRef} />
          {endContent}
        </FieldGroup>
      ) : (
        <RACInput
          {...inputProps}
          ref={inputRef}
          className={(renderProps) => inputStyles({ ...renderProps, className: "min-h-11" })}
        />
      )}
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
    </AriaTextField>
  );
}
