import {
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  House,
  Info,
  LoaderCircle,
  Menu,
  Minus,
  User,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";

// One icon set (lucide-react, from the React Aria Tailwind starter kit's own icon choice), at three sizes and one
// stroke width, so every icon on the site has the same weight. The brand logo (Brand.tsx) stays hand-drawn.

const ICONS = {
  user: User,
  house: House,
  wrench: Wrench,
  menu: Menu,
  close: X,
  check: Check,
  minus: Minus,
  "chevron-down": ChevronDown,
  "chevron-right": ChevronRight,
  info: Info,
  "circle-check": CircleCheck,
  "circle-alert": CircleAlert,
  spinner: LoaderCircle,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];
/** The three sizes, in px. */
export type IconSize = 16 | 20 | 24;
/** The one stroke width, in the icon's 24-unit drawing. */
export const ICON_STROKE = 2;

/** An icon: decorative by default (hidden from screen readers; the text beside it says what it means). */
export function Icon({ name, size = 20, className = "" }: { name: IconName; size?: IconSize; className?: string }) {
  const Glyph = ICONS[name];
  return <Glyph aria-hidden="true" width={size} height={size} strokeWidth={ICON_STROKE} className={`icon flex-none ${className}`} />;
}
