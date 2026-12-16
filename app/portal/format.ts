// Small helpers for the portal's lease pages (milestone 2): money, dates and the province and state lists. The
// server checks everything again (worker/leases.js); these only shape what the page shows and sends.

/** 122550 → "$1,225.50". */
export const money = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const DATE = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });

/** "2027-01-01" → "Jan 1, 2027". */
export const dateLabel = (ymd: string) => DATE.format(new Date(`${ymd}T00:00:00Z`));

/** "Jan 1, 2027 to Dec 31, 2027", or "From Jan 1, 2027, month to month". */
export const leaseDates = (start: string, end: string | null) =>
  end ? `${dateLabel(start)} to ${dateLabel(end)}` : `From ${dateLabel(start)}, month to month`;

/** "Main, 1 Test Street, Toronto". */
export const placeLabel = (p: { unit_label?: string; street: string; city: string }) =>
  [p.unit_label, p.street, p.city].filter(Boolean).join(", ");

export type Option = { id: string; label: string };

export const COUNTRIES: Option[] = [
  { id: "CA", label: "Canada" },
  { id: "US", label: "United States" },
];

export const REGIONS: Record<"CA" | "US", Option[]> = {
  CA: [
    ["AB", "Alberta"], ["BC", "British Columbia"], ["MB", "Manitoba"], ["NB", "New Brunswick"],
    ["NL", "Newfoundland and Labrador"], ["NS", "Nova Scotia"], ["NT", "Northwest Territories"], ["NU", "Nunavut"],
    ["ON", "Ontario"], ["PE", "Prince Edward Island"], ["QC", "Quebec"], ["SK", "Saskatchewan"], ["YT", "Yukon"],
  ].map(([id, label]) => ({ id, label })),
  US: [
    ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"],
    ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"],
    ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"],
    ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"],
    ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"],
    ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"],
    ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"],
    ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
    ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"],
    ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
  ].map(([id, label]) => ({ id, label })),
};

/** Sends JSON to a portal address and gives back { ok, status, data }. Network trouble reads as a failed answer. */
export async function send(path: string, method: string, body?: unknown) {
  try {
    const res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok && data.ok === true, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "Check your connection and try again." } as Record<string, unknown> };
  }
}

/** The server's field names → the message shown under each field. */
export const FIELD_MESSAGES: Record<string, string> = {
  file: "Choose the signed lease as a PDF, up to 20 MB.",
  start_date: "Enter the date the lease starts.",
  end_date: "Enter an end date after the start date, or choose month to month.",
  total_rent: "Enter the total monthly rent, like 2450 or 2450.00.",
  street: "Enter the street address.",
  city: "Enter the city.",
  country: "Choose the country.",
  region: "Choose the province or state.",
  postal_code: "Enter a postal code like M2R 1G6, or a ZIP code like 30126.",
  property_id: "Choose one of your properties.",
  first_name: "Enter the tenant's first name.",
  last_name: "Enter the tenant's last name.",
  email: "Enter an email address like name@example.com.",
  rent: "Enter the tenant's monthly share, up to $20,000.",
};

/** The server's answer as { message, fields } for a form: each named field gets its message. */
export function fieldErrors(data: Record<string, unknown>) {
  const fields: Record<string, string> = {};
  for (const f of (data.fields as string[] | undefined) ?? []) fields[f] = FIELD_MESSAGES[f] ?? "Check this field.";
  return { message: String(data.error || "Something went wrong. Please try again."), fields };
}
