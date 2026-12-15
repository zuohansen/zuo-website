// /account/action: where the portal's emailed links land (set your password, confirm your email). No analytics.
// The page itself is app/portal/ActionPage.tsx.

import type { Route } from "./+types/account-action";
import { ActionPage } from "../portal/ActionPage";

export const meta: Route.MetaFunction = () => [
  { title: "Set your password · Prospect Horizon Properties" },
  { name: "robots", content: "noindex, nofollow" },
  { name: "referrer", content: "origin" },
];

export default function AccountAction() {
  return <ActionPage />;
}
