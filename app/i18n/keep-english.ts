// Names that are never translated: businesses, products and services the pages mention. Translators leave them as
// they are, and scripts/check-i18n.mjs doesn't count a value as "still English" when it is only one of these.
export const KEEP_ENGLISH = [
  "Prospect Horizon Properties",
  "Meta",
  "Hemlane",
  "HomeGuide",
  "Angi",
  "BiggerPockets",
  "iPropertyManagement",
  "Tellus",
  "NARPM",
  "Lula",
  "Landlord Studio",
  "AppFolio",
  "Buildium",
  "Realtor.com",
  "Google",
  "Stripe",
  "PostHog",
  "Thumbtack",
  "Zelle",
  "Leafgone",
] as const;
