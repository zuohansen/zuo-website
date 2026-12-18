// /vendors/continue?t=... The page a vendor's sign-in link opens. It loads no analytics. Only its button signs the
// vendor in (a post to /api/vendor/session), so email apps that open links to scan them can't use the link up.
// The Worker checks the link's shape, then serves this page with its data (see `continueView` in worker/index.js);
// the same page shows the session post's expired and wrong-site answers.

import { Form } from "react-aria-components";
import type { Route } from "./+types/vendor-continue";
import type { PageHandle } from "../root";
import { Button } from "../components/Button";
import { MiniPage } from "../worker-pages/MiniPage";
import { type ContinueData, SITE_NAME, usePageData } from "../worker-pages/page-data";

export const meta: Route.MetaFunction = () => [
  { title: `Continue to your vendor page · ${SITE_NAME}` },
  { name: "robots", content: "noindex, nofollow" },
];

// No analytics on this page.
export const handle: PageHandle = {};

export default function VendorContinue() {
  const data = usePageData<ContinueData>();
  if (!data) return <MiniPage />;
  switch (data.view) {
    case "continue":
      return (
        <MiniPage heading="Continue to your vendor page">
          <p>Press the button to sign in. You'll stay signed in on this device for {data.days} days.</p>
          <Form method="post" action="/api/vendor/session">
            <input type="hidden" name="t" value={data.t} />
            <Button type="submit">Continue to your vendor page</Button>
          </Form>
        </MiniPage>
      );
    case "incomplete":
      return (
        <MiniPage heading="This link doesn't work">
          <p>This link is incomplete.</p>
          <p>Copy the whole link from the email.</p>
        </MiniPage>
      );
    case "expired":
      return (
        <MiniPage heading="This link doesn't work">
          <p>This link has expired or was already used.</p>
          <p>
            <a href="/vendors/sign-in">Get a new link</a>
          </p>
        </MiniPage>
      );
    case "wrong-site":
      return (
        <MiniPage heading="This link doesn't work">
          <p>This link isn't one of ours.</p>
          <p>Open the link from your email.</p>
        </MiniPage>
      );
  }
}
