// Dates, times and numbers, written the way each language writes them (through the browser's own Intl, so no
// library). Prices stay in dollars in every language: "$1,150".
import { DEFAULT_LOCALE, type Locale } from "./locale";

/** The language tag Intl reads: Simplified Chinese for the mainland, Mexican Spanish. */
const INTL: Record<Locale, string> = { en: "en-US", zh: "zh-Hans-CN", es: "es-MX" };

type DateInput = Date | string | number;
const toDate = (value: DateInput) => (value instanceof Date ? value : new Date(value));

/** "Jan 11, 2027" / "2027年1月11日" / "11 ene 2027". Pass `timeZone` (for example a job's) to read the date there. */
export function formatDate(value: DateInput, locale: Locale, options: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat(INTL[locale], { dateStyle: "medium", ...options }).format(toDate(value));
}

/** "2:00 PM" / "14:00" / "2:00 p.m.". */
export function formatTime(value: DateInput, locale: Locale, options: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat(INTL[locale], { timeStyle: "short", ...options }).format(toDate(value));
}

/** Date and time together. */
export function formatDateTime(value: DateInput, locale: Locale, options: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat(INTL[locale], { dateStyle: "medium", timeStyle: "short", ...options }).format(toDate(value));
}

/** A plain number with the language's digit grouping: 1,150 in English, 1,150 in Chinese, 1,150 in Mexican Spanish. */
export function formatNumber(value: number, locale: Locale, options: Intl.NumberFormatOptions = {}): string {
  return new Intl.NumberFormat(INTL[locale], options).format(value);
}

/** A price in whole dollars, in every language: "$1,150". Cents appear only when the amount has them. */
export function formatPrice(dollars: number, locale: Locale = DEFAULT_LOCALE): string {
  const whole = Number.isInteger(dollars);
  return `$${formatNumber(dollars, locale, { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}
