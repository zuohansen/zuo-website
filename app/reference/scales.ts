// The standard Tailwind scales the site uses. Class names are written out in full so Tailwind finds them.
export const TEXT_SIZES = [
  { name: "text-xs", px: 12, cls: "text-xs" },
  { name: "text-sm", px: 14, cls: "text-sm" },
  { name: "text-base", px: 16, cls: "text-base" },
  { name: "text-lg", px: 18, cls: "text-lg" },
  { name: "text-xl", px: 20, cls: "text-xl" },
  { name: "text-2xl", px: 24, cls: "text-2xl" },
  { name: "text-3xl", px: 30, cls: "text-3xl" },
  { name: "text-4xl", px: 36, cls: "text-4xl" },
  { name: "text-5xl", px: 48, cls: "text-5xl" },
  { name: "text-6xl", px: 60, cls: "text-6xl" },
  { name: "text-7xl", px: 72, cls: "text-7xl" },
] as const;

export const WEIGHTS = [
  { name: "font-normal", value: 400, cls: "font-normal" },
  { name: "font-medium", value: 500, cls: "font-medium" },
  { name: "font-semibold", value: 600, cls: "font-semibold" },
  { name: "font-bold", value: 700, cls: "font-bold" },
] as const;

export const SPACING = [
  { name: "1", px: 4, cls: "w-1" },
  { name: "2", px: 8, cls: "w-2" },
  { name: "3", px: 12, cls: "w-3" },
  { name: "4", px: 16, cls: "w-4" },
  { name: "5", px: 20, cls: "w-5" },
  { name: "6", px: 24, cls: "w-6" },
  { name: "8", px: 32, cls: "w-8" },
  { name: "10", px: 40, cls: "w-10" },
  { name: "12", px: 48, cls: "w-12" },
  { name: "16", px: 64, cls: "w-16" },
  { name: "20", px: 80, cls: "w-20" },
  { name: "24", px: 96, cls: "w-24" },
] as const;

export const CORNERS = [
  { name: "rounded-sm", px: "4", cls: "rounded-sm", use: "" },
  { name: "rounded-md", px: "6", cls: "rounded-md", use: "Chips and small tags" },
  { name: "rounded-lg", px: "8", cls: "rounded-lg", use: "Buttons and fields" },
  { name: "rounded-xl", px: "12", cls: "rounded-xl", use: "" },
  { name: "rounded-2xl", px: "16", cls: "rounded-2xl", use: "Cards" },
  { name: "rounded-full", px: "full", cls: "rounded-full", use: "Pills and dots" },
] as const;

export const SCREENS = [
  { name: "sm", px: 640 },
  { name: "md", px: 768 },
  { name: "lg", px: 1024 },
  { name: "xl", px: 1280 },
] as const;

export const LEADINGS = [
  { name: "leading-none", value: "1", cls: "leading-none" },
  { name: "leading-tight", value: "1.25", cls: "leading-tight" },
  { name: "leading-snug", value: "1.375", cls: "leading-snug" },
  { name: "leading-normal", value: "1.5", cls: "leading-normal" },
  { name: "leading-relaxed", value: "1.625", cls: "leading-relaxed" },
] as const;

export const BORDERS = [
  { name: "border", px: 1, cls: "border" },
  { name: "border-2", px: 2, cls: "border-2" },
] as const;

export const SHADOWS = [
  { name: "shadow-sm", cls: "shadow-sm" },
  { name: "shadow-md", cls: "shadow-md" },
  { name: "shadow-lg", cls: "shadow-lg" },
  { name: "shadow-xl", cls: "shadow-xl" },
] as const;
