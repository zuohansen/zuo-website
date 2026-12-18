// The shared parts from app/components, rendered as they are now. Nothing here is styled on its own: if a part
// changes, this page changes with it.
import { Button, LinkButton, type ButtonSize, type ButtonVariant } from "../components/Button";
import {
  FieldRow,
  Fieldset,
  FormStatus,
  InputField,
  PreviewNote,
  PrivacyNote,
  SelectField,
  TextAreaField,
  formCardClass,
} from "../components/fields";
import { Card, type CardKind } from "../components/Card";
import { StatusMessage, type StatusKind } from "../components/StatusMessage";
import { Button as KitButton } from "../components/kit/Button";
import { Checkbox } from "../components/kit/Checkbox";
import { Disclosure, DisclosureHeader, DisclosurePanel } from "../components/kit/Disclosure";
import { DropZone, Text } from "../components/kit/DropZone";
import { Link } from "../components/kit/Link";
import { ProgressBar } from "../components/kit/ProgressBar";
import { Radio, RadioGroup } from "../components/kit/RadioGroup";
import { Slider } from "../components/kit/Slider";
import { TextField } from "../components/kit/TextField";
import { ToggleButton } from "../components/kit/ToggleButton";
import { Icon } from "../components/Icon";
import { PasswordField } from "../portal/shared";

const VARIANTS: { id: ButtonVariant; use: string }[] = [
  { id: "lamp", use: "amber call to action" },
  { id: "ghost", use: "outlined, on navy" },
  { id: "quiet", use: "outlined, on daylight" },
];
const SIZES: ButtonSize[] = ["md", "sm"];
const KINDS: StatusKind[] = ["working", "success", "error", "preview", "empty"];
const CARDS: { kind: CardKind; title: string; use: string }[] = [
  { kind: "card", title: "Card", use: "the white (dark: navy) card forms and results sit on" },
  { kind: "panel", title: "Panel", use: "tinted, for a side note or summary beside a card" },
  { kind: "empty", title: "Empty", use: "dashed outline, for nothing here yet" },
];
const OPTIONS = [
  { id: "roof", label: "Roof repair" },
  { id: "plumbing", label: "Plumbing" },
  { id: "hvac", label: "Heating and cooling" },
];

function Label({ children }: { children: React.ReactNode }) {
  return <h4 className="text-sm font-semibold text-muted">{children}</h4>;
}

/** `suffix` keeps ids unique, because the page shows every part twice (light and dark). */
export function Parts({ suffix }: { suffix: string }) {
  return (
    <div className="grid gap-8 bg-paper p-4 text-ink md:p-6">
      <section className="grid gap-4">
        <h3>Buttons</h3>
        <p className="text-sm text-muted">
          Three looks, each in two sizes: md (the standard button) and sm (the header one). Hover, press and keyboard focus show when you use
          a part.
        </p>
        {VARIANTS.map((v) => (
          <div key={v.id} className="grid gap-2">
            <Label>
              {v.id}: {v.use}
            </Label>
            <div className={`flex flex-wrap items-center gap-3 rounded-2xl p-4 ${v.id === "ghost" ? "bg-night" : "bg-card"}`}>
              {SIZES.map((s) => (
                <Button key={s} variant={v.id} size={s}>
                  {v.id} {s}
                </Button>
              ))}
              {SIZES.map((s) => (
                <LinkButton key={`l${s}`} variant={v.id} size={s} href="#parts">
                  Link {s}
                </LinkButton>
              ))}
              <Button variant={v.id} isDisabled>
                Disabled
              </Button>
              <Button variant={v.id} isPending>
                Pending
              </Button>
            </div>
          </div>
        ))}
        <div className="grid gap-2">
          <Label>text, destructive and icon: the starter kit's other looks</Label>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-card p-4">
            <KitButton variant="text">Text</KitButton>
            <KitButton variant="destructive">Destructive</KitButton>
            <KitButton variant="text" isDisabled>
              Text, disabled
            </KitButton>
            <KitButton variant="destructive" isDisabled>
              Destructive, disabled
            </KitButton>
            <KitButton variant="quiet" size="icon" aria-label="Close">
              <Icon name="close" size={20} />
            </KitButton>
          </div>
        </div>
        <div className="grid gap-2">
          <Label>Links, each on a line of its own, so each is 44px tall (min-h-11)</Label>
          <div className="flex flex-wrap items-center gap-x-4 rounded-2xl bg-card px-4">
            <Link href="#parts" className="inline-flex min-h-11 items-center">
              Inherit (underlined)
            </Link>
            <Link href="#parts" variant="plain" className="inline-flex min-h-11 items-center">
              Plain
            </Link>
            <span className="rounded-md bg-night px-2">
              <Link href="#parts" variant="lamp" className="inline-flex min-h-11 items-center">
                Lamp, on navy
              </Link>
            </span>
          </div>
        </div>
      </section>

      <section className="grid gap-4">
        <h3>Fields</h3>
        <div className={formCardClass}>
          <InputField label="First name" inputProps={{ placeholder: "Pat" }} />
          <InputField label="Email" labelNote="(optional)" hint="We only use this to reply to you." inputProps={{ placeholder: "pat@example.com" }} />
          <InputField label="Phone" error="Enter a phone number with at least 10 digits." defaultValue="404" />
          <InputField label="Phone, with a hint and an error" hint="Include the area code." error="Enter a phone number with at least 10 digits." defaultValue="404" />
          <InputField label="Email, read only" isReadOnly defaultValue="owner@example.com" />
          <InputField label="Email, disabled" isDisabled defaultValue="owner@example.com" />
          <FieldRow cols={2}>
            <InputField label="City" />
            <InputField label="State" />
          </FieldRow>
          <PasswordField id={`ref-password-${suffix}`} label="Password" />
          <PasswordField id={`ref-new-password-${suffix}`} label="New password" hint="At least 8 characters." />
          <PasswordField id={`ref-bad-password-${suffix}`} label="Password, with an error" error="Enter your password." />
          <SelectField label="Trade" hint="Choose the closest match." placeholder="Choose" options={OPTIONS} />
          <SelectField label="Trade, chosen" options={OPTIONS} defaultSelectedKey="plumbing" />
          <SelectField label="Trade, with an error" placeholder="Choose" options={OPTIONS} error="Choose a trade." />
          <SelectField label="Trade, disabled" placeholder="Choose" options={OPTIONS} isDisabled />
          <TextAreaField label="Notes" labelNote="(optional)" hint="Anything we should know before we visit." textAreaProps={{ rows: 3 }} />
          <TextAreaField label="Notes, with an error" error="Tell us a little more." textAreaProps={{ rows: 2 }} />
          <Fieldset legend="A group of fields">
            <InputField label="Street" />
          </Fieldset>
        </div>
      </section>

      <section className="grid gap-4">
        <h3>Choices</h3>
        <p className="text-sm text-muted">A chosen or pressed control is lamp amber, the site's colour for what is on.</p>
        <div className={formCardClass}>
          <Checkbox defaultSelected>Checked box</Checkbox>
          <Checkbox>Empty box</Checkbox>
          <Checkbox isIndeterminate>Some chosen</Checkbox>
          <Checkbox isDisabled>Disabled, empty</Checkbox>
          <Checkbox isDisabled defaultSelected>
            Disabled, checked
          </Checkbox>
          <Checkbox isInvalid description="Needed to continue." errorMessage="Tick the box to continue.">
            Invalid, with a message
          </Checkbox>
          <RadioGroup label="Radio buttons" defaultValue="a">
            <Radio value="a">Chosen</Radio>
            <Radio value="b">Not chosen</Radio>
            <Radio value="c" isDisabled>
              Disabled
            </Radio>
          </RadioGroup>
          <RadioGroup label="Radio buttons, with a hint and an error" description="Choose one." errorMessage="Choose one." isInvalid>
            <Radio value="a">First</Radio>
            <Radio value="b">Second</Radio>
          </RadioGroup>
          <div className="flex flex-wrap gap-3">
            <ToggleButton defaultSelected>Hide</ToggleButton>
            <ToggleButton>Show</ToggleButton>
            <ToggleButton isDisabled>Disabled</ToggleButton>
            <ToggleButton isDisabled defaultSelected>
              Disabled, on
            </ToggleButton>
          </div>
          <Slider label="Slider" showOutput defaultValue={40} />
          <Slider label="Slider, disabled" showOutput defaultValue={40} isDisabled />
          <TextField label="Amount" prefix="$" inputProps={{ placeholder: "1,250" }} />
          <ProgressBar label="Uploading" value={60} />
          <ProgressBar label="Waiting" isIndeterminate />
        </div>
      </section>

      <section className="grid gap-4">
        <h3>Drop zone and disclosure</h3>
        <div className={formCardClass}>
          <DropZone aria-label="Drop files here">
            <Text slot="label">Drop files here</Text>
          </DropZone>
          <div className="grid gap-2">
            <Disclosure defaultExpanded>
              <DisclosureHeader>Open</DisclosureHeader>
              <DisclosurePanel>
                <p className="text-sm">The panel's content shows when the header is pressed.</p>
              </DisclosurePanel>
            </Disclosure>
            <Disclosure>
              <DisclosureHeader>Closed</DisclosureHeader>
              <DisclosurePanel>
                <p className="text-sm">Hidden until opened.</p>
              </DisclosurePanel>
            </Disclosure>
            <Disclosure isDisabled>
              <DisclosureHeader>Disabled</DisclosureHeader>
              <DisclosurePanel>
                <p className="text-sm">Never shown.</p>
              </DisclosurePanel>
            </Disclosure>
          </div>
        </div>
      </section>

      <section className="grid gap-4">
        <h3>Cards</h3>
        <div className="grid gap-4">
          {CARDS.map((c) => (
            <Card key={c.kind} kind={c.kind} title={c.title}>
              <p>Cards use rounded-2xl, 20px of padding on phones and 32px from md up. This one is {c.use}.</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="grid gap-4">
        <h3>Status messages</h3>
        <div className={formCardClass}>
          {KINDS.map((kind) => (
            <StatusMessage key={kind} kind={kind}>
              {kind}: a message of this kind
            </StatusMessage>
          ))}
          <StatusMessage kind="error">
            error: a longer message wraps onto a second line, and the icon stays at the top of it, so a long sentence in a narrow box still reads
            cleanly.
          </StatusMessage>
          <FormStatus state="done">Thanks. We have your details.</FormStatus>
          <FormStatus state="error">Something went wrong. Please try again.</FormStatus>
          <PreviewNote>Preview: this page isn't connected, so nothing is sent.</PreviewNote>
          <PrivacyNote>We never share your details.</PrivacyNote>
        </div>
      </section>
    </div>
  );
}
