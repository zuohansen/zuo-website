// /tenants/invite: where a tenant's emailed invite lands (milestone 2). No analytics. The page itself is
// app/portal/InvitePage.tsx.

import type { Route } from "./+types/tenant-invite";
import { InvitePage } from "../portal/InvitePage";

export const meta: Route.MetaFunction = () => [
  { title: "Your invite · Prospect Horizon Properties" },
  { name: "robots", content: "noindex, nofollow" },
  { name: "referrer", content: "origin" },
];

export default function TenantInvite() {
  return <InvitePage />;
}
