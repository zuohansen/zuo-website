// The questions at the bottom of the pricing section. Pricing.tsx shows them, and the home page's structured data for
// search and AI answer engines (app/lib/structured-data.ts) lists the same ones, so the two always match.
export const FAQ: [question: string, answer: string][] = [
  [
    "How can you charge no monthly fee?",
    "We get paid from what we save you on repairs, not from your rent. When a repair costs less than its benchmark price, we keep half the saving. If we don't save you money, we don't earn anything.",
  ],
  [
    "What if a repair costs more than the benchmark?",
    "We earn nothing on it. The price guarantee still applies: no repair costs you more than the point 75% of the way up the published range.",
  ],
  [
    "What counts as a saving?",
    "Only finished repairs. The saving is the benchmark price minus the price you paid. A skipped or delayed repair never counts.",
  ],
  [
    "Which cost guide do you use?",
    "The published benchmark price for that job in your area, from free public cost guides, so you can check any price yourself. Every repair statement names the guide and shows the range.",
  ],
  [
    "Who handles leasing?",
    "We partner with licensed local realtors, who find tenants and bill you directly. A landlord can also use their own agent.",
  ],
  [
    "Where do you work?",
    "New York City, the Tri-State area, Greater Atlanta and Greater Toronto. Coming soon across the U.S. and Canada.",
  ],
];
