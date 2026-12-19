import { useLocale, type Locale } from "./locale";

/** A home page section's own messages. Each file in ./messages/home/ exports one object with en, zh and es, all the
 *  same shape (typed by the English), so sections are translated independently:
 *    const t = useMessages(heroMessages); … {t.headline}
 *  Shared chrome (headers, footer, switch, 404) stays in ./messages/{en,zh,es}.ts and is read with useT(). */
export function useMessages<T>(messages: Record<Locale, T>): T {
  return messages[useLocale()];
}
