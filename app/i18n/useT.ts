import { useLocale } from "./locale";
import { getMessages, type Messages } from "./messages";

/** The current page's messages: `const t = useT(); … {t.header.signIn}`. The language comes from the address (/zh/…,
 *  /es/…), so the server-built page and the browser always agree. */
export function useT(): Messages {
  return getMessages(useLocale());
}
