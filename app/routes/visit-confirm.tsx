// /visits/confirm?t=... Hansen's private page from his "Vendor times" email: one of the vendor's times to pick, an
// optional note and a button. Nothing changes until the button is pressed (a post to /api/visits/confirm), so email
// apps that open links to check them can't confirm a visit. It loads no analytics.
// The Worker checks the link first (an unknown, expired or used link answers 404), then serves this page with its
// data (see `confirmView` in worker/index.js); the same page shows the post's answers.

import { Form } from "react-aria-components";
import type { Route } from "./+types/visit-confirm";
import type { PageHandle } from "../root";
import { Button } from "../components/Button";
import { TextAreaField } from "../components/fields";
import { Radio, RadioGroup } from "../components/kit/RadioGroup";
import { MiniPage } from "../worker-pages/MiniPage";
import { type ConfirmData, SITE_NAME, usePageData } from "../worker-pages/page-data";

export const meta: Route.MetaFunction = () => [
  { title: `Confirm a visit · ${SITE_NAME}` },
  { name: "robots", content: "noindex, nofollow" },
];

// No analytics on this page.
export const handle: PageHandle = {};

export default function VisitConfirm() {
  const data = usePageData<ConfirmData>();
  if (!data) return <MiniPage />;
  switch (data.view) {
    case "pick":
      return <PickTime data={data} />;
    case "invalid":
      return (
        <MiniPage heading="This link doesn't work">
          <p>This link has expired or was already used.</p>
          <p>Use the link in a newer vendor email.</p>
        </MiniPage>
      );
    case "wrong-site":
      return (
        <MiniPage heading="This link doesn't work">
          <p>This link isn't one of ours.</p>
          <p>Open the link from your email.</p>
        </MiniPage>
      );
    case "pick-time":
      return (
        <MiniPage heading="Choose one of the vendor's times">
          <p>
            <a href={`/visits/confirm?t=${encodeURIComponent(data.t)}`}>Go back</a> and choose a time.
          </p>
        </MiniPage>
      );
    case "done":
      return (
        <MiniPage heading="Visit confirmed">
          <p>
            {data.business}: {data.when} ({data.zone}).
          </p>
          <p>
            We emailed {data.contact} the time, the address{data.note ? ", your note" : ""} and their link to upload the
            quote after the visit.
          </p>
        </MiniPage>
      );
    case "not-sent":
      return (
        <MiniPage heading="Saved, but the email didn't go out">
          <p>
            The visit is saved: {data.when}. Call or text {data.contact} at {data.phone}, or try again from the same
            link.
          </p>
        </MiniPage>
      );
  }
}

function PickTime({ data }: { data: Extract<ConfirmData, { view: "pick" }> }) {
  return (
    <MiniPage heading={`Confirm a visit with ${data.business}`}>
      <p>
        {data.job}, {data.city}, {data.state}. Times are {data.zone}.
      </p>
      {data.confirmed ? (
        <p>
          Confirmed now: <strong>{data.confirmed}</strong>. Choose another time to change it; {data.contact} gets a new
          email.
        </p>
      ) : null}
      <Form method="post" action="/api/visits/confirm">
        <input type="hidden" name="t" value={data.t} />
        <RadioGroup name="start" label="Choose the visit time" defaultValue={data.selected} className="mb-4">
          {data.options.map((o) => (
            <Radio key={o.start} value={o.start} className="rounded-lg border border-control px-3">
              {o.label}
            </Radio>
          ))}
        </RadioGroup>
        <TextAreaField
          name="comment"
          maxLength={data.maxNote}
          className="mb-4"
          label={`Note to ${data.contact}`}
          labelNote="(optional)"
          textAreaProps={{
            id: "comment",
            rows: 4,
            placeholder: "Added to the confirmation email, after the line that confirms the visit.",
          }}
        />
        <Button type="submit">Confirm and email {data.contact}</Button>
      </Form>
    </MiniPage>
  );
}
