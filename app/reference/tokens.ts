// The site's colours, read straight from app.css so this page can never drift from the real values. The light set
// is the first `:root { … }` block; the dark set is the `:root[data-theme="dark"] { … }` block, which holds only the
// colours that change in dark mode.
import css from "../app.css?raw";

function block(selector: RegExp): Record<string, string> {
  const m = css.match(selector);
  const out: Record<string, string> = {};
  if (!m) return out;
  for (const [, name, value] of m[1].matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) out[name] = value.trim();
  return out;
}

const rootVars = block(/:root\s*\{([^}]*)\}/);
const darkVars = block(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/);

/** What each colour is for, in plain words. The names are the Tailwind names: bg-night, text-lamp, border-line … */
const GROUPS: { title: string; note: string; colours: [name: string, use: string][] }[] = [
  {
    title: "Night (header, hero, contact, footer)",
    note: "Always dark navy, in both themes.",
    colours: [
      ["night", "Main navy background"],
      ["night-2", "Slightly lighter navy, for cards on navy"],
      ["night-ink", "Text on navy"],
      ["night-muted", "Quieter text on navy"],
      ["night-line", "Thin lines on navy"],
    ],
  },
  {
    title: "Lamp (every call to action)",
    note: "Amber, like a lit window.",
    colours: [
      ["lamp", "Button background"],
      ["lamp-hover", "Button background on hover"],
      ["lamp-ink", "Text on a lamp button"],
    ],
  },
  {
    title: "Daylight (the page body and cards)",
    note: "These switch between light and dark.",
    colours: [
      ["paper", "Page background"],
      ["card", "Cards and forms"],
      ["ink", "Main text"],
      ["muted", "Quieter text"],
      ["line", "Borders and dividers"],
      ["tint", "Soft panel background"],
    ],
  },
  {
    title: "Savings and warnings",
    note: "Green only for savings and the price guarantee, red only for errors and overcharges.",
    colours: [
      ["save", "Green text"],
      ["save-wash", "Green background"],
      ["over", "Red text"],
      ["over-wash", "Red background"],
    ],
  },
  {
    title: "Pictures (the hero scene and the phone drawings)",
    note: "Used only inside drawings.",
    colours: [
      ["sky-top", "Top of the night sky"],
      ["sky-low", "Sky near the roofs"],
      ["house", "House silhouettes"],
      ["window-off", "Unlit windows"],
      ["phone-bg", "Phone screen"],
      ["phone-bar", "Phone top bar"],
      ["phone-ink", "Phone text"],
      ["phone-muted", "Phone quiet text"],
      ["phone-line", "Phone lines"],
      ["phone-in", "Message bubble, received"],
      ["phone-out", "Message bubble, sent"],
      ["phone-save", "Phone green"],
      ["shadow", "Shadow colour"],
    ],
  },
];

export type Swatch = { name: string; use: string; light: string; dark: string };

export const COLOUR_GROUPS = GROUPS.map((g) => ({
  title: g.title,
  note: g.note,
  swatches: g.colours.map(([name, use]): Swatch => ({
    name,
    use,
    light: rootVars[name] ?? "",
    dark: darkVars[name] ?? rootVars[name] ?? "",
  })),
}));

/** The settings for the dark theme, as inline styles for a wrapper. Inside it every `bg-paper`, `text-ink` … is dark. */
export const DARK_STYLE = Object.fromEntries(Object.entries(darkVars).map(([k, v]) => [`--${k}`, v])) as React.CSSProperties;
/** The light settings, so a light panel stays light even when the device is in dark mode. */
export const LIGHT_STYLE = Object.fromEntries(
  Object.keys(darkVars).map((k) => [`--${k}`, rootVars[k]]),
) as React.CSSProperties;
