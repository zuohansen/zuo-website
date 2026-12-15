import { track } from "../../lib/analytics";

// Helpers for the home page's second half (pricing, contact, log-in box), moved unchanged from the old page script.

/** Events sent once per visit, as the old `trackOnce`. */
const tracked = new Set<string>();
export function trackOnce(name: string, props?: Record<string, unknown>) {
  if (tracked.has(name)) return;
  tracked.add(name);
  track(name, props ?? {});
}

/** Money as the old page showed it: "$1,354", or "$1,354.50" when there are cents. */
export function fmt(n: number) {
  const c = Math.round(n * 100) / 100;
  const hasCents = Math.abs(c - Math.trunc(c)) > 0.001;
  return "$" + c.toLocaleString("en-US", { minimumFractionDigits: hasCents ? 2 : 0, maximumFractionDigits: 2 });
}

/** A field's number, or NaN when it isn't one (the old `num`). */
export function num(value: string) {
  const v = parseFloat(value);
  return Number.isFinite(v) ? v : NaN;
}

export const RATES = { share: 0.5, ceiling: 0.75, typicalLow: 0.1, typicalHigh: 0.12 };

/** The extra checks some fields have, with their messages. */
export type Check = "email" | "phone" | "zip";
const checks: Record<Check, (v: string) => true | string> = {
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || "Enter an email address like name@example.com.",
  phone: (v) => v.replace(/\D/g, "").length >= 10 || "Enter a phone number with at least 10 digits.",
  zip: (v) => /^\d{5}(-\d{4})?$/.test(v) || "Enter a 5-digit ZIP code.",
};

/** A field's rule: `msg` when it's required and empty, `check` for its format. */
export type Rule = { required?: boolean; msg?: string; check?: Check };

/** The message to show for a value, or "" when it's fine (the old `validate`). */
export function fieldError(value: string, rule: Rule | undefined) {
  const v = value.trim();
  if (!rule) return "";
  if (rule.required && !v) return rule.msg || "Fill in this field.";
  if (v && rule.check) {
    const result = checks[rule.check](v);
    if (result !== true) return result;
  }
  return "";
}

/** The phone number on the contact section and in the tenant's log-in box. */
export const PHONE_HREF = "sms:+14704704669";
export const PHONE_TEXT = "(470) 470-4669";
