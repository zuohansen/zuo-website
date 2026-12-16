// /reference: one page that shows the design system (text scale, spacing, corners, colours and the shared parts).
// It exists for the team to look at on staging and on the developer's computer. The Worker answers 404 for it on the
// real site (worker/index.js), the page is marked noindex, and it has no analytics.

import type { Route } from "./+types/reference";
import { ReferencePage } from "../reference/ReferencePage";

export const meta: Route.MetaFunction = () => [
  { title: "Design reference · Prospect Horizon Properties" },
  { name: "robots", content: "noindex, nofollow" },
];

export default function Reference() {
  return <ReferencePage />;
}
