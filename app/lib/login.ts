// Opens the home page's log-in box from anywhere on the page (the account bar, the menu, a link).
// The box listens for this event; this keeps the header and the box independent of each other.

export type LoginKind = "owner" | "tenant";
export const OPEN_LOGIN = "ph:open-login";

export function openLogin(kind: LoginKind) {
  window.dispatchEvent(new CustomEvent<LoginKind>(OPEN_LOGIN, { detail: kind }));
}
