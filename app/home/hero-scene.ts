// The hero's night scene as data: 70 stars and a street of small rentals (one to four units each), drawn from a
// seeded random so they look the same on every visit and are the same in the prerendered page and in the browser.
// The numbers and the order of the random draws are exactly the old page script's (stars first, then windows).

let seed = 11;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

export type Star = { left: string; top: string; size: number; duration: string; delay: string };

export const STARS: Star[] = [];
for (let i = 0; i < 70; i++) {
  const size = rand() < 0.2 ? 2.5 : 1.5;
  const left = (rand() * 100).toFixed(2) + "%";
  const top = (rand() * 60).toFixed(2) + "%";
  const duration = (3 + rand() * 4).toFixed(2) + "s";
  const delay = (-rand() * 6).toFixed(2) + "s";
  STARS.push({ left, top, size, duration, delay });
}

/** The ground line's y in the street's 1600 × 300 drawing. */
export const GROUND = 300;

type Home = { x: number; w: number; h: number; roof: "gable" | "flat"; floors: number; cols: number; chimney?: boolean };

const HOMES: Home[] = [
  { x: 10, w: 140, h: 118, roof: "gable", floors: 2, cols: 2, chimney: true },
  { x: 168, w: 108, h: 86, roof: "gable", floors: 1, cols: 2 },
  { x: 296, w: 214, h: 150, roof: "flat", floors: 3, cols: 4 },
  { x: 530, w: 136, h: 108, roof: "gable", floors: 2, cols: 2 },
  { x: 686, w: 184, h: 128, roof: "gable", floors: 2, cols: 3, chimney: true },
  { x: 890, w: 116, h: 92, roof: "gable", floors: 1, cols: 2 },
  { x: 1026, w: 196, h: 140, roof: "flat", floors: 3, cols: 3 },
  { x: 1242, w: 144, h: 112, roof: "gable", floors: 2, cols: 2, chimney: true },
  { x: 1406, w: 190, h: 122, roof: "gable", floors: 2, cols: 3 },
];

export type Win = { x: string; y: string; height: string };
export type House = {
  body: { x: number; y: number; width: number; height: number };
  /** A gable roof's triangle, or null for a flat roof. */
  gable: string | null;
  /** A flat roof's parapet, or null for a gable roof. */
  parapet: { x: number; y: number; width: number; height: number } | null;
  chimney: { x: string; y: string; height: string } | null;
  /** The first of this house's windows in WINDOWS, and how many it has. */
  firstWin: number;
  winCount: number;
};

export const HOUSES: House[] = [];
export const WINDOWS: Win[] = [];
/** Which windows are lit when the page opens. */
export const WINDOWS_ON: boolean[] = [];

for (const h of HOMES) {
  const top = GROUND - h.h;
  const house: House = {
    body: { x: h.x, y: top, width: h.w, height: h.h },
    gable:
      h.roof === "gable"
        ? `${h.x - 8},${top} ${h.x + h.w / 2},${(top - h.w * 0.3).toFixed(1)} ${h.x + h.w + 8},${top}`
        : null,
    parapet: h.roof === "gable" ? null : { x: h.x - 4, y: top - 8, width: h.w + 8, height: 8 },
    chimney: h.chimney
      ? { x: (h.x + h.w * 0.68).toFixed(1), y: (top - h.w * 0.27).toFixed(1), height: (h.w * 0.15).toFixed(1) }
      : null,
    firstWin: WINDOWS.length,
    winCount: 0,
  };
  const rowH = (h.h - 18) / h.floors;
  const step = h.w / (h.cols + 1);
  for (let r = 0; r < h.floors; r++) {
    for (let c = 0; c < h.cols; c++) {
      WINDOWS.push({
        x: (h.x + step * (c + 1) - 9).toFixed(1),
        y: (top + 12 + r * rowH).toFixed(1),
        height: Math.min(26, rowH - 16).toFixed(1),
      });
      WINDOWS_ON.push(rand() < 0.3);
    }
  }
  house.winCount = WINDOWS.length - house.firstWin;
  HOUSES.push(house);
}

/** The owner's texts in the hero phone, in order. */
export type Quote = { label: string; price: string; best?: boolean };
export type ThreadItem =
  | { kind: "day"; text: string }
  | { kind: "msg"; text: string; time: string; out?: boolean; quotes?: Quote[] };

export const THREAD: ThreadItem[] = [
  { kind: "day", text: "Monday" },
  {
    kind: "msg",
    text: "Your gutters are due for cleaning before the winter rain. We got 3 quotes, and I checked each one against the published benchmark price for that job in your area, $102 to $174.",
    quotes: [
      { label: "Quote A", price: "$100", best: true },
      { label: "Quote B", price: "$150" },
      { label: "Quote C", price: "$375" },
    ],
    time: "10:02 AM",
  },
  { kind: "msg", text: "I recommend quote A: $100, which is $38 under the benchmark. Reply YES to approve.", time: "10:03 AM" },
  { kind: "msg", text: "YES", time: "10:15 AM", out: true },
  { kind: "day", text: "Thursday" },
  {
    kind: "msg",
    text: "Done. The gutters and downspouts are clear, and the cleaner sent before-and-after photos, plus photos of the roof. You saved $38 against the benchmark, and you keep $19.",
    time: "2:30 PM",
  },
  { kind: "day", text: "Saturday" },
  {
    kind: "msg",
    text: "Your tenant reported a leak in the living-room ceiling after tonight's storm. We walked them through putting a bucket under it and clearing the area. Nothing is needed from you tonight.",
    time: "11:40 PM",
  },
  { kind: "day", text: "Tuesday" },
  {
    kind: "msg",
    text: "3 roofers inspected the roof and the attic. All 3 traced the leak to a cracked pipe boot, the seal around a vent pipe. The published benchmark price for replacing one is $150 to $450.",
    quotes: [
      { label: "Quote A", price: "$200", best: true },
      { label: "Quote B", price: "$325" },
      { label: "Quote C", price: "$425" },
    ],
    time: "4:05 PM",
  },
  {
    kind: "msg",
    text: "I recommend quote A: $200 to replace the pipe boot, which is $100 under the benchmark. Reply YES to approve.",
    time: "4:06 PM",
  },
  { kind: "msg", text: "YES", time: "4:20 PM", out: true },
  { kind: "day", text: "Friday" },
  {
    kind: "msg",
    text: "Fixed. The roofer sent photos from the roof and the attic, and your tenant confirmed the ceiling stayed dry in the next rain. You saved $100 against the benchmark, and you keep $50.",
    time: "5:45 PM",
  },
];
