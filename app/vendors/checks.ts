// The same checks as the server (worker/index.js: emailShape and usPhone), moved unchanged from the old vendors
// page. The server also checks that the email's domain can receive mail.

export function emailShape(v: string) {
  if (v.length > 254) return false;
  const at = v.lastIndexOf("@");
  if (at < 1) return false;
  const local = v.slice(0, at);
  const domain = v.slice(at + 1);
  if (local.length > 64 || /^\.|\.$|\.\./.test(local)) return false;
  return /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) &&
    /^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/.test(domain);
}

// Area codes of the Caribbean and Bermuda, which share the +1 numbering plan with the U.S. and Canada.
const NOT_US_CA = new Set([
  "242", "246", "264", "268", "284", "345", "441", "473", "649", "658", "664",
  "721", "758", "767", "784", "809", "829", "849", "868", "869", "876",
]);

/** A U.S. or Canadian number written as "(404) 555-0123", or "" if it isn't one. */
export function usPhone(raw: string) {
  const s = String(raw || "").trim();
  if (!/^\+?[\d\s().-]+$/.test(s)) return "";
  let d = s.replace(/\D/g, "");
  if (s.startsWith("+") && !(d.length === 11 && d[0] === "1")) return "";
  if (d.length === 11 && d[0] === "1") d = d.slice(1);
  if (d.length !== 10) return "";
  const area = d.slice(0, 3);
  const exchange = d.slice(3, 6);
  if (!/^[2-9][0-8]\d$/.test(area) || /^[2-9]11$/.test(area) || NOT_US_CA.has(area)) return "";
  if (!/^[2-9]\d\d$/.test(exchange) || /^[2-9]11$/.test(exchange)) return "";
  return `(${area}) ${exchange}-${d.slice(6)}`;
}

/** The step-1 fields, in page order, with the old `data-msg` (empty) and `data-check` (shape) messages. */
export const REQUIRED = {
  job: "Choose the job you're responding to.",
  business_name: "Enter your business name.",
  contact_name: "Enter the name of the person we should contact.",
  phone: "Enter your phone number.",
  email: "Enter your email address.",
} as const;

export type RequiredField = keyof typeof REQUIRED;

/** The message for one step-1 field, or "" when it's fine. */
export function fieldMessage(name: RequiredField, raw: string) {
  const v = raw.trim();
  if (!v) return REQUIRED[name];
  if (name === "email" && !emailShape(v)) return "Enter an email address like name@example.com.";
  if (name === "phone" && !usPhone(v)) return "Enter a U.S. or Canadian phone number, like (404) 555-0123.";
  return "";
}
