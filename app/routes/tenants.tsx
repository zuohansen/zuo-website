// /tenants: tenants sign in to the tenant portal (board card #6). The page itself is app/portal/SignInPage.tsx.

import { Link as AriaLink } from "react-aria-components";
import type { Route } from "./+types/tenants";
import type { PageHandle } from "../root";
import { TenantDashboard } from "../portal/TenantDashboard";
import { SignInPage, type SignInWords } from "../portal/SignInPage";
import { PORTAL_ANALYTICS, phoneLinkClass } from "../portal/shared";

export const meta: Route.MetaFunction = () => [
  { title: "Tenant sign-in · Prospect Horizon Properties" },
  { name: "robots", content: "noindex, nofollow" },
];

export const handle: PageHandle = { analytics: PORTAL_ANALYTICS };

const WORDS: SignInWords = {
  portal: "tenant",
  title: "Sign in to your tenant account",
  copy: (
    <>
      <p>See your lease and the rent due, and pay your rent.</p>
      <p>
        New tenant? Your landlord sends you an invite by email. Questions? Text or call{" "}
        <AriaLink href="sms:+14704704669" className={phoneLinkClass}>
          (470) 470-4669
        </AriaLink>
        .
      </p>
    </>
  ),
  resetIntro:
    "Forgot your password? Enter your email. If it has an account with us, we'll email you a link to set a new one.",
  greeting: "Your rent",
  emptyTitle: "Your rent and lease will show here",
  emptyText: "Your landlord is setting up your lease. You'll see the rent due here.",
  dashboard: <TenantDashboard />,
};

export default function Tenants() {
  return <SignInPage words={WORDS} />;
}
