// /visits/confirm?t=... Hansen's private page from his "Vendor times" email: one of the vendor's times to pick, an
// optional note and a button. Nothing changes until the button is pressed (a post to /api/visits/confirm), so email
// apps that open links to check them can't confirm a visit. It loads no analytics.
// The Worker checks the link first (an unknown, expired or used link answers 404), then serves this page with its
// data (see `confirmView` in worker/index.js); the same page shows the post's answers.

import { Form, Label, Radio, RadioGroup, TextArea, TextField } from "react-aria-components";
import type { Route } from "./+types/visit-confirm";
import type { PageHandle } from "../root";
import { LampButton, MiniPage } from "../worker-pages/MiniPage";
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
        <MiniPage heading="This link isn't valid">
          <p>It may have expired. Use the link in a newer vendor email.</p>
        </MiniPage>
      );
    case "wrong-site":
      return (
        <MiniPage heading="Wrong site">
          <p>Open the link from your email.</p>
        </MiniPage>
      );
    case "pick-time":
      return (
        <MiniPage heading="Pick one of the vendor's times">
          <p>
            <a href={`/visits/confirm?t=${encodeURIComponent(data.t)}`}>Go back</a> and pick a time.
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
            estimate after the visit.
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
          Confirmed now: <strong>{data.confirmed}</strong>. Pick another time to change it; {data.contact} gets a new
          email.
        </p>
      ) : null}
      <Form method="post" action="/api/visits/confirm">
        <input type="hidden" name="t" value={data.t} />
        <RadioGroup name="start" defaultValue={data.selected} className="mb-4 grid min-w-0 gap-2">
          <Label className="-mb-0.5 text-[1rem] font-[650]">Pick the visit time</Label>
          {data.options.map((o) => (
            <Radio
              key={o.start}
              value={o.start}
              className="group flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2.5"
            >
              <span
                aria-hidden="true"
                className="mr-[3px] ml-[5px] grid size-[13px] shrink-0 place-items-center rounded-full border border-muted bg-card group-selected:border-lamp group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-lamp"
              >
                <span className="hidden size-[7px] rounded-full bg-lamp group-selected:block" />
              </span>
              {o.label}
            </Radio>
          ))}
        </RadioGroup>
        <TextField name="comment" maxLength={data.maxNote} className="mb-4 grid min-w-0 content-start gap-1.5">
          <Label className="text-[0.95rem] font-[650]">Note to {data.contact} (optional)</Label>
          <TextArea
            id="comment"
            rows={4}
            placeholder="Added to the confirmation email, after the line that confirms the visit."
            className="min-h-[88px] w-full resize-y rounded-lg border border-line bg-paper px-3 py-2.5 text-ink"
          />
        </TextField>
        <LampButton>Confirm and email {data.contact}</LampButton>
      </Form>
    </MiniPage>
  );
}
