import { en, type Messages } from "./en";
import { zh } from "./zh";
import { es } from "./es";
import type { Locale } from "../locale";

export type { Messages };

const MESSAGES: Record<Locale, Messages> = { en, zh, es };

/** One language's messages, outside React (a route's `meta`, the build, tests). Inside a component use useT(). */
export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale];
}
