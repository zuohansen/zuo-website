import type { ComponentPropsWithoutRef, ReactNode, Ref } from "react";
import { Input, Label, TextField as RACTextField, type InputProps, type Key, type SelectProps, type TextAreaProps, type TextFieldProps } from "react-aria-components";
import { TextField } from "./kit/TextField";
import { Select, SelectItem } from "./kit/Select";
import { StatusMessage } from "./StatusMessage";
import { formCardClass } from "./Card";

// The form pieces shared by the home page's contact and log-in forms and the vendor forms, now thin wrappers over
// the starter kit's TextField and Select (components/kit). Every field sits on a card (`formCardClass`), so it uses
// the daylight colours (paper, line, ink), which switch with dark mode.
//
// Errors are controlled by the page, as in the old scripts: pass `error` (the message) to show it under the field,
// mark the field invalid (aria-invalid="true", red border) and link it with aria-describedby. The fields use
// validationBehavior="aria", so React Aria never shows its own messages or blocks a submit.

export { formCardClass };

type FieldBase = {
  /** The label text, e.g. "First name". */
  label: ReactNode;
  /** Muted text after the label, e.g. "(optional)" or "(U.S. or Canada)". */
  labelNote?: ReactNode;
  /** Muted help text under the control. */
  hint?: ReactNode;
  /** The error message to show; empty or undefined means the field is fine. */
  error?: string;
  /** Extra classes on the field's wrapper. */
  className?: string;
};

/** A one-line text field. `id` goes on the <input>. Native attributes that TextField doesn't take (placeholder,
 *  spellCheck, autoCapitalize, tabIndex) go in `inputProps`. */
export function InputField({
  label,
  labelNote,
  hint,
  error,
  className = "",
  inputRef,
  inputProps,
  ...props
}: Omit<TextFieldProps, "className" | "children" | "isInvalid" | "validationBehavior"> &
  FieldBase & { inputRef?: Ref<HTMLInputElement>; inputProps?: Omit<InputProps, "className"> }) {
  return (
    <TextField
      {...props}
      validationBehavior="aria"
      isInvalid={!!error}
      className={className}
      label={label}
      labelNote={labelNote}
      description={hint}
      errorMessage={error}
      inputRef={inputRef}
      inputProps={inputProps}
    />
  );
}

/** A multi-line text field. `rows` and `placeholder` go in `textAreaProps`. */
export function TextAreaField({
  label,
  labelNote,
  hint,
  error,
  className = "",
  textAreaRef,
  textAreaProps,
  ...props
}: Omit<TextFieldProps, "className" | "children" | "isInvalid" | "validationBehavior"> &
  FieldBase & { textAreaRef?: Ref<HTMLTextAreaElement>; textAreaProps?: Omit<TextAreaProps, "className"> }) {
  return (
    <TextField
      {...props}
      multiline
      validationBehavior="aria"
      isInvalid={!!error}
      className={className}
      label={label}
      labelNote={labelNote}
      description={hint}
      errorMessage={error}
      textAreaRef={textAreaRef}
      textAreaProps={textAreaProps}
    />
  );
}

export type SelectOption = { id: string; label: string };

/** A choice from a list (the kit's Select). `placeholder` is the old empty first option ("Choose", "Loading
 *  jobs…"); `value` is the chosen option's id, or null for none. A hidden native select carries `name` and the
 *  value into FormData, "" when nothing is chosen, as before. Every option is at least 44px tall. */
export function SelectField({
  label,
  labelNote,
  hint,
  error,
  className = "",
  options,
  buttonRef,
  ...props
}: Omit<SelectProps<SelectOption>, "className" | "children" | "isInvalid" | "validationBehavior" | "value" | "onChange"> &
  FieldBase & {
    options: readonly SelectOption[];
    value?: string | null;
    onChange?: (value: string | null) => void;
    /** The trigger button, e.g. to focus the first field with an error. */
    buttonRef?: Ref<HTMLButtonElement>;
  }) {
  const { value, onChange, ...rest } = props;
  return (
    <Select<SelectOption>
      {...rest}
      value={value as Key | null | undefined}
      onChange={onChange ? (k) => onChange(k == null ? null : String(k)) : undefined}
      validationBehavior="aria"
      isInvalid={!!error}
      className={className}
      label={label}
      labelNote={labelNote}
      description={hint}
      errorMessage={error}
      items={options}
      buttonRef={buttonRef}
    >
      {(o) => (
        <SelectItem id={o.id} textValue={o.label}>
          {o.label}
        </SelectItem>
      )}
    </Select>
  );
}

/** A labelled group of fields (the old fieldset and legend, e.g. "Property address"). */
export function Fieldset({
  legend,
  className = "",
  children,
  ...props
}: Omit<ComponentPropsWithoutRef<"fieldset">, "className"> & { legend: ReactNode; className?: string }) {
  return (
    <fieldset {...props} className={`m-0 grid min-w-0 gap-3 border-0 p-0 ${className}`}>
      <legend className="mb-2 p-0 text-base font-semibold">{legend}</legend>
      {children}
    </fieldset>
  );
}

/** Two or three fields side by side (old `.row.two` and `.row.three`), stacked on phones. */
export function FieldRow({ cols, children }: { cols: 2 | 3; children: ReactNode }) {
  const grid =
    cols === 2
      ? "row two sm:grid-cols-2"
      : "row three sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.2fr)]";
  return <div className={`${grid} grid grid-cols-1 gap-4`}>{children}</div>;
}

/** The status line under a form: green when `state` is "done", red when "error", muted while working. Announced
 *  politely. A thin wrapper over StatusMessage. `compact` drops the reserved line height (the log-in box). */
export function FormStatus({
  id,
  state,
  compact,
  children,
}: {
  id?: string;
  state?: "done" | "error";
  compact?: boolean;
  children?: ReactNode;
}) {
  const kind = state === "done" ? "success" : state === "error" ? "error" : "working";
  return (
    <StatusMessage id={id} kind={kind} compact={compact}>
      {children}
    </StatusMessage>
  );
}

/** The "Preview: … nothing is sent" note at the top of a form away from the real site. */
export function PreviewNote({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <StatusMessage id={id} kind="preview" className="preview-note">
      {children}
    </StatusMessage>
  );
}

/** The small muted privacy line above a form's button. */
export function PrivacyNote({ children }: { children: ReactNode }) {
  return <p className="privacy-note text-sm text-muted">{children}</p>;
}

/** The hidden spam box only bots fill in: name "company_website", off screen, out of the tab order. */
export function SpamTrap({ id, inputRef }: { id: string; inputRef?: Ref<HTMLInputElement> }) {
  return (
    <div className="trap absolute -left-96 h-px w-px overflow-hidden" aria-hidden="true">
      <RACTextField id={id} name="company_website" autoComplete="off">
        <Label>Leave this empty</Label>
        <Input ref={inputRef} tabIndex={-1} />
      </RACTextField>
    </div>
  );
}
