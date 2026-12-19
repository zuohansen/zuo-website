// The contact form's street address box, with address suggestions (Hansen, 2026-12-16). As the lead types, the page
// asks our server (worker/address.js), which asks Google's Places API for matching U.S. and Canadian addresses. Picking
// one fills in the street, city, state and ZIP code; the unit stays the lead's to type. The lead can always ignore the
// list and type the address by hand. If suggestions aren't available, the box works as a plain text box.
//
// Built with React Aria's ComboBox in the site's look; Google's terms ask for "Powered by Google" under the list,
// so that line stays in English in every language. The other words come from the contact messages (`address`).

import { useEffect, useRef, useState, type Ref } from "react";
import { ComboBox, Input, ListBox, ListBoxItem } from "react-aria-components";
import { Description, FieldError, Label, inputStyles } from "../components/kit/Field";
import { Popover } from "../components/kit/Popover";
import { itemStyles } from "../components/kit/ListBox";

export type PickedAddress = { street: string; city: string; state: string; zip: string; country: string };
type Suggestion = { id: string; main: string; secondary: string };
/** The box's own words, in the page's language (contactMessages[locale].address). */
export type AddressMessages = { hint: string; none: string; looking: string };

const newSession = () => {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

async function ask(path: string, body: unknown) {
  try {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function AddressField({
  id, name, label, messages, value, onChange, onBlur, onPick, error, inputRef, enabled,
}: {
  id: string; name: string; label: string; messages: AddressMessages; value: string; onChange: (v: string) => void; onBlur: () => void;
  onPick: (a: PickedAddress) => void; error?: string; inputRef?: Ref<HTMLInputElement>; enabled: boolean;
}) {
  const [items, setItems] = useState<Suggestion[]>([]);
  // "looking" while asking, "none" when Google found nothing, "" otherwise. The list stays open while it looks, so
  // the suggestions appear in it when they arrive.
  const [lookup, setLookup] = useState<"" | "looking" | "none">("");
  const session = useRef("");
  const picked = useRef(""); // the text the last pick filled in, so it doesn't ask again for it
  const off = useRef(false); // set when the server says suggestions aren't available

  // Asks for suggestions 250 ms after the lead stops typing, from the 4th character.
  useEffect(() => {
    const q = value.trim();
    if (!enabled || off.current || q.length < 4 || q === picked.current) {
      setItems([]);
      setLookup("");
      return;
    }
    setLookup("looking");
    let stale = false;
    const timer = setTimeout(async () => {
      if (!session.current) session.current = newSession();
      const data = await ask("/api/address/suggest", { q, session: session.current });
      if (stale) return;
      if (!data) {
        off.current = true; // no key, or Google isn't answering: stop asking, the box still works by hand
        setLookup("");
        return setItems([]);
      }
      const found = (data.suggestions as Suggestion[]) || [];
      setItems(found);
      setLookup(found.length ? "" : "none");
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [value, enabled]);

  const choose = async (key: string | number | null) => {
    const s = items.find((x) => x.id === key);
    if (!s) return;
    picked.current = s.main;
    onChange(s.main);
    setItems([]);
    setLookup("");
    const data = await ask("/api/address/details", { id: s.id, session: session.current });
    session.current = ""; // one session per round of typing and picking
    const a = data && (data.address as PickedAddress);
    if (a && a.street) {
      picked.current = a.street;
      onPick(a);
    } else {
      // Google sometimes can't give the parts of an address it just suggested (seen on staging, 2026-12-16: "Place
      // ID is no longer valid"). Fill the city and state from the suggestion's second line, counted from the end:
      // "Atlanta, GA, USA" or "North York, Toronto, ON, Canada" (city Toronto, province ON). The lead types the ZIP code.
      const parts = s.secondary.split(",").map((x) => x.trim()).filter(Boolean);
      if (parts.length >= 3) {
        const last = parts[parts.length - 1];
        onPick({ street: s.main, city: parts[parts.length - 3], state: parts[parts.length - 2], zip: "", country: last === "Canada" ? "CA" : last === "USA" ? "US" : "" });
      }
    }
  };

  return (
    <ComboBox
      id={`${id}-combo`}
      allowsCustomValue
      allowsEmptyCollection={lookup !== ""}
      menuTrigger="input"
      inputValue={value}
      onInputChange={onChange}
      onSelectionChange={(key) => void choose(key)}
      items={items}
      isRequired
      isInvalid={!!error}
      validationBehavior="aria"
      className="field group relative grid min-w-0 grid-cols-1 content-start gap-1.5 font-sans"
    >
      <Label>{label}</Label>
      <Input
        id={id}
        name={name}
        ref={inputRef}
        autoComplete="address-line1"
        onBlur={onBlur}
        className={(renderProps) => inputStyles({ ...renderProps, className: "min-h-11" })}
      />
      {enabled ? <Description className="sr-only">{messages.hint}</Description> : null}
      <FieldError>{error}</FieldError>
      <Popover className="min-w-(--trigger-width)">
        <ListBox
          items={items}
          className="box-border max-h-72 overflow-auto p-1 outline-hidden"
          renderEmptyState={() => (
            <p className="px-3 py-2 text-sm text-muted">
              {lookup === "none" ? messages.none : messages.looking}
            </p>
          )}
        >
          {(s) => (
            <ListBoxItem id={s.id} textValue={`${s.main}, ${s.secondary}`} className={itemStyles}>
              <span className="grid">
                <span className="font-semibold">{s.main}</span>
                {s.secondary ? <span className="text-sm text-muted">{s.secondary}</span> : null}
              </span>
            </ListBoxItem>
          )}
        </ListBox>
        <p className="border-t border-line px-3 py-1.5 text-right text-xs text-muted">Powered by Google</p>
      </Popover>
    </ComboBox>
  );
}
