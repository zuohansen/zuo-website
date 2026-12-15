import type { ComponentPropsWithoutRef, ReactNode, Ref } from "react";
import {
  Button as AriaButton,
  FieldError,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Select,
  SelectValue,
  Text,
  TextArea,
  TextField,
  type InputProps,
  type Key,
  type SelectProps,
  type TextAreaProps,
  type TextFieldProps,
} from "react-aria-components";

// The form pieces shared by the home page's contact and log-in forms and the vendor forms. Every field sits on a
// card (`formCardClass`), so it uses the daylight colours (paper, line, ink), which switch with dark mode.
//
// Errors are controlled by the page, as in the old scripts: pass `error` (the message) to show it under the field,
// mark the field invalid (aria-invalid="true", red border on text inputs) and link it with aria-describedby.
// The fields use validationBehavior="aria", so React Aria never shows its own messages or blocks a submit.

/** The old `.lead-form` card: white (or dark) card, rounded, with 16px between rows. Add the PostHog block classes
 *  (`lead-form`, `vendor-form`, `login-form`) yourself. Buttons inside need "justify-self-start" (old `.lead-form .btn`). */
export const formCardClass = "grid min-w-0 gap-[16px] rounded-[14px] bg-card p-[clamp(18px,3vw,32px)] text-ink";

const fieldClass = "field grid min-w-0 content-start gap-[6px] grid-cols-[minmax(0,1fr)]";
const labelClass = "text-[0.95rem] font-[650]";
const controlClass = "w-full min-h-[46px] rounded-[8px] border border-solid border-line bg-paper px-[12px] py-[10px] text-ink placeholder:text-muted";
const errorClass = "err text-[0.88rem] text-over [text-wrap:pretty]";
const hintClass = "text-[0.95rem] text-muted";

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

function FieldLabel({ label, labelNote }: Pick<FieldBase, "label" | "labelNote">) {
  return (
    <Label className={labelClass}>
      {label}
      {labelNote ? (
        <>
          {" "}
          <span className="opt font-normal text-muted">{labelNote}</span>
        </>
      ) : null}
    </Label>
  );
}

/** A one-line text field (React Aria TextField + Label + Input + FieldError). `id` goes on the <input>.
 *  Native attributes that TextField doesn't take (placeholder, spellCheck, autoCapitalize, tabIndex) go in `inputProps`. */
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
    <TextField {...props} validationBehavior="aria" isInvalid={!!error} className={`${fieldClass} ${className}`}>
      <FieldLabel label={label} labelNote={labelNote} />
      <Input {...inputProps} ref={inputRef} className={`${controlClass} aria-invalid:border-over`} />
      {hint ? <Text slot="description" className={hintClass}>{hint}</Text> : null}
      <FieldError className={errorClass}>{error}</FieldError>
    </TextField>
  );
}

/** A multi-line text field (React Aria TextField + TextArea). `rows` and `placeholder` go in `textAreaProps`. */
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
    <TextField {...props} validationBehavior="aria" isInvalid={!!error} className={`${fieldClass} ${className}`}>
      <FieldLabel label={label} labelNote={labelNote} />
      <TextArea {...textAreaProps} ref={textAreaRef} className={`${controlClass} min-h-[88px] resize-y`} />
      {hint ? <Text slot="description" className={hintClass}>{hint}</Text> : null}
      <FieldError className={errorClass}>{error}</FieldError>
    </TextField>
  );
}

export type SelectOption = { id: string; label: string };

/** A choice from a list (React Aria Select), styled like the old native <select>. `placeholder` is the old empty
 *  first option ("Choose", "Loading jobs…"); `value` is the chosen option's id, or null for none. A hidden native
 *  select carries `name` and the value into FormData, "" when nothing is chosen, as before. */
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
    <Select
      {...rest}
      value={value as Key | null | undefined}
      onChange={onChange ? (k) => onChange(k == null ? null : String(k)) : undefined}
      validationBehavior="aria"
      isInvalid={!!error}
      className={`${fieldClass} ${className}`}
    >
      <FieldLabel label={label} labelNote={labelNote} />
      <AriaButton
        ref={buttonRef}
        className={`${controlClass} flex cursor-default items-center justify-between gap-[8px] text-left leading-[24px]`}
      >
        <SelectValue className="min-w-0 truncate" />
        <svg className="flex-none" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      </AriaButton>
      {hint ? <Text slot="description" className={hintClass}>{hint}</Text> : null}
      <FieldError className={errorClass}>{error}</FieldError>
      <Popover className="min-w-(--trigger-width) overflow-auto rounded-[8px] border border-solid border-line bg-card text-ink shadow-[0_20px_40px_-20px_var(--shadow)]">
        <ListBox items={options} className="py-[4px] outline-none">
          {(o) => (
            <ListBoxItem
              id={o.id}
              textValue={o.label}
              className="cursor-default px-[12px] py-[8px] outline-none focused:bg-tint selected:font-[650]"
            >
              {o.label}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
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
    <fieldset {...props} className={`m-0 grid min-w-0 gap-[12px] border-0 p-0 ${className}`}>
      <legend className="mb-[8px] p-0 text-[1rem] font-[650]">{legend}</legend>
      {children}
    </fieldset>
  );
}

/** Two or three fields side by side (old `.row.two` and `.row.three`), stacked at 560px wide or less. */
export function FieldRow({ cols, children }: { cols: 2 | 3; children: ReactNode }) {
  const grid =
    cols === 2
      ? "row two grid-cols-[repeat(2,minmax(0,1fr))]"
      : "row three grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.2fr)]";
  return <div className={`${grid} grid gap-[16px] max-[561px]:grid-cols-[minmax(0,1fr)]`}>{children}</div>;
}

/** The status line under a form: bold, green when `state` is "done", red when "error". Announced politely.
 *  `compact` drops the reserved line height (the log-in box). */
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
  return (
    <p
      id={id}
      role="status"
      aria-live="polite"
      data-state={state}
      className={`form-status font-[650] ${compact ? "" : "min-h-[1.6em]"} data-[state=done]:text-save data-[state=error]:text-over`}
    >
      {children}
    </p>
  );
}

/** The "Preview: … nothing is sent" note at the top of a form away from the real site. */
export function PreviewNote({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="preview-note rounded-[8px] bg-tint px-[12px] py-[9px] text-[0.86rem] text-muted">
      {children}
    </p>
  );
}

/** The small muted privacy line above a form's button. */
export function PrivacyNote({ children }: { children: ReactNode }) {
  return <p className="privacy-note text-[0.88rem] text-muted">{children}</p>;
}

/** The hidden spam box only bots fill in: name "company_website", off screen, out of the tab order. */
export function SpamTrap({ id, inputRef }: { id: string; inputRef?: Ref<HTMLInputElement> }) {
  return (
    <div className="trap absolute left-[-9999px] h-px w-px overflow-hidden" aria-hidden="true">
      <TextField id={id} name="company_website" autoComplete="off">
        <Label>Leave this empty</Label>
        <Input ref={inputRef} tabIndex={-1} />
      </TextField>
    </div>
  );
}
