// /owners: landlords sign in to the owner portal (board card #6). The page itself is app/portal/SignInPage.tsx.

import { Link as AriaLink } from "react-aria-components";
import type { Route } from "./+types/owners";
import type { PageHandle } from "../root";
import { SignInPage, type SignInWords } from "../portal/SignInPage";
import { PORTAL_ANALYTICS } from "../portal/shared";
import { OwnerDashboard } from "../portal/OwnerDashboard";

export const meta: Route.MetaFunction = () => [
  { title: "Owner sign-in · Prospect Horizon Properties" },
  { name: "robots", content: "noindex, nofollow" },
];

export const handle: PageHandle = { analytics: PORTAL_ANALYTICS };

const WORDS: SignInWords = {
  portal: "owner",
  title: "Sign in to your owner account",
  copy: (
    <>
      <p>See your leases, your tenants and the rent, all in one place.</p>
      <p>
        New to Prospect Horizon Properties? <AriaLink href="/#contact">Tell us about your property</AriaLink>.
      </p>
    </>
  ),
  resetIntro:
    "First time here, or forgot your password? Enter your email. If it has an account with us, we'll email you a link to set your password.",
  greeting: "Your rentals",
  emptyTitle: "Your leases will show here",
  emptyText: "Next, you'll add a lease, attach its property and invite your tenants. That part is being built now.",
  dashboard: <OwnerDashboard />,
};

export default function Owners() {
  return <SignInPage words={WORDS} />;
}
