/**
 * Writes fixtures/*.jsonl: bun scripts/fixtures.ts
 * The rooms, places and numbers are made up; only the area's number and bounds are the game's. Nothing here was
 * recorded from the running game yet.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = join(import.meta.dirname, "../fixtures");
mkdirSync(out, { recursive: true });

/** Always the same "random" numbers. */
let state = 7;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647;

/** A cave: a grid with crooked walls and some cells left out. */
const plan = [
  "..####....###....", //
  ".######.######...",
  "###..####.####.##",
  "##....#####..####",
  ".####..##..#####.",
  "..######.####....",
];
const [LEFT, TOP, WIDE, HIGH] = [-1040, -4210, 48, 46];
const corners = plan
  .concat("")
  .map((_, r) => Array.from({ length: 18 }, (_, c) => [LEFT + (c + (random() - 0.5) * 0.5) * WIDE, TOP - (r + (random() - 0.5) * 0.5) * HIGH] as const));
const wall = new Map<string, number[]>();
/** The points between two corners, the same from both sides. */
function between(a: readonly [number, number], b: readonly [number, number]): number[] {
  const key = `${a}|${b}`;
  const back = wall.get(`${b}|${a}`);
  if (back) return back.reduceRight<number[]>((all, _, i) => (i % 2 ? all : [...all, back[i]!, back[i + 1]!]), []);
  const points = [1, 2, 3].flatMap((i) => [a[0] + ((b[0] - a[0]) * i) / 4 + (random() - 0.5) * 9, a[1] + ((b[1] - a[1]) * i) / 4 + (random() - 0.5) * 9]);
  wall.set(key, points);
  return points;
}
const cells: { middle: [number, number]; shape: number[] }[] = [];
plan.forEach((line, r) =>
  [...line].forEach((cell, c) => {
    if (cell !== "#") return;
    const around = [corners[r]![c]!, corners[r]![c + 1]!, corners[r + 1]![c + 1]!, corners[r + 1]![c]!];
    const shape = around.flatMap((from, i) => [...from, ...between(from, around[(i + 1) % 4]!)]).map((n) => Math.round(n * 10));
    cells.push({ middle: [LEFT + (c + 0.5) * WIDE, TOP - (r + 0.5) * HIGH], shape });
  }),
);

const AREA = 1;
const outline = { t: "outline", area: AREA, rooms: cells.map((c) => c.shape) };
const spot = cells.findIndex((c) => c.middle[0] > -700 && c.middle[1] < -4300);
const near = (i: number, reach: number) =>
  Math.hypot(cells[i]!.middle[0] - cells[spot]!.middle[0], (cells[i]!.middle[1] - cells[spot]!.middle[1]) * 1.4) < reach;
const seen = (reach: number) => ({ t: "rooms", area: AREA, seen: cells.map((_, i) => (near(i, reach) ? "2" : near(i, reach + 60) ? "1" : "0")).join("") });

const [TAKEN, SECRET, REVEALED, TRACKED] = [1, 2, 4, 8];
/** kind, how many, how many of them taken */
const things: [number, number, number][] = [
  [33, 4, 1],
  [34, 4, 2],
  [24, 3, 2],
  [27, 1, 0],
  [29, 5, 1],
  [35, 1, 0],
  [0, 4, 2],
  [17, 14, 5],
  [13, 2, 0],
  [53, 1, 0],
  [2, 3, 1],
  [15, 2, 0],
  [26, 1, 0],
  [4, 1, 0],
];
const icons = (all = false) => {
  state = 99;
  const list = things.flatMap(([kind, count, taken]) =>
    Array.from({ length: count }, (_, i) => {
      const [x, y] = cells[Math.floor(random() * cells.length)]!.middle;
      const flags =
        (kind === 13 || kind === 53 ? 0 : TRACKED) |
        (all || i < taken ? TAKEN : 0) |
        (i === count - 1 && kind === 17 ? SECRET : 0) |
        (kind === 24 && i === 2 ? REVEALED : 0);
      return [kind, Math.round(x + (random() - 0.5) * 26), Math.round(y + (random() - 0.5) * 22), flags];
    }),
  );
  return { t: "icons", area: AREA, list };
};
const [x, y] = cells[spot]!.middle.map(Math.round) as [number, number];
const hello = { t: "hello", exporter: "0.1.2", stage: 4, off: [], game: "Steam build 5845748", stamp: "5fb441a5", slowUs: 210, slowWhat: "outline" };
const place = { t: "place", doing: "play", area: AREA, x, y };
const ori = {
  t: "ori",
  light: 1240,
  ore: 6,
  keys: 2,
  buttons: [1002, 1001, 2013],
  slots: 5,
  shards: [
    [39, 1],
    [8, 2],
    [2, 1],
    [22, 1],
  ],
};
const quests = {
  t: "quests",
  list: [
    { name: "A long way home", kind: 0, text: "Made-up words for a main quest that are long enough to need a second line." },
    { name: "Something lost", kind: 1, text: "Look near the water.", followed: true },
    { name: "A favour", kind: 1 },
    { name: "They say", kind: 2, text: "Someone heard a noise in the dark." },
  ],
};
const pictures = { t: "pictures", art: false, maps: [], failed: [AREA] };

type Line = Record<string, unknown>;
/** The same message from the save that is played after the title screen was reached for the `save`th time. */
const of = (save: number, line: Line): Line => ({ ...line, save });
const firstSave = [place, outline, seen(170), icons(), ori, quests].map((l) => (l === outline ? l : of(1, l)));
const tap = (text: string): Line => ({ tap: text });
/** From the map: turn the hints on in Setup and come back. */
const hintsOn = [tap("Ori"), tap("Setup"), tap("Hints"), tap("Map")];
const all: Line[] = [hello, place, outline, seen(170), icons(), ori, quests];
const fixtures: Record<string, Line[]> = {
  "start-1-no-window-yet": [{ t: "hello", exporter: "0.1.2", stage: 1, off: [] }],
  "start-2-title-screen": [
    { ...hello, stage: 3 },
    { t: "place", doing: "menu" },
  ],
  "start-3-loading-a-save": [
    { ...hello, stage: 3 },
    { t: "place", doing: "loading" },
  ],
  "start-switched-off": [{ t: "hello", exporter: "0.1.2", stage: 1, off: [], brake: true }],
  "map-first-seconds": [hello, place],
  "map-painting-comes": all,
  "map-without-pictures": [...all, pictures],
  "map-few-rooms": [hello, place, outline, seen(60), icons(), pictures],
  "map-nothing-left": [hello, place, outline, seen(900), icons(true), pictures],
  "map-nothing-known": [hello, place, outline, seen(-61), { ...icons(), list: icons().list.filter((i) => !(i[3]! & REVEALED)) }, pictures],
  "map-hints-on": [...all, pictures, ...hintsOn],
  "map-hints-on-nothing-left": [hello, place, outline, seen(900), icons(true), pictures, ...hintsOn],
  "map-cut-scene": [...all, pictures, { t: "place", doing: "scene" }],
  "map-other-save": [hello, ...firstSave, pictures, { t: "place", save: 2, doing: "menu" }, of(2, place)],
  "map-other-save-read": [hello, ...firstSave, pictures, { t: "place", save: 2, doing: "menu" }, of(2, place), of(2, seen(60)), of(2, icons())],
  "start-2-back-at-the-title": [hello, ...firstSave, pictures, tap("Quests"), { t: "place", save: 2, doing: "menu" }],
  "map-rooms-kept-failing": [...all, pictures, { ...hello, off: ["rooms: it kept failing"] }],
  "map-position-unknown": [hello, { t: "place", doing: "play", area: AREA }, outline, seen(170), icons(), pictures],
  "map-icons-unknown": [{ ...hello, off: ["icons: IsCollectedState"] }, place, outline, seen(170), pictures],
  "map-area-unknown": [hello, { t: "place", doing: "play" }],
  "map-new-area-old-rooms": [...all, pictures, { t: "place", doing: "play", area: 9, x: 400, y: -4400 }],
  "map-of-the-area-before": [...all, pictures, { t: "place", doing: "play" }],
  "map-icons-kept-failing": [...all, pictures, { ...hello, off: ["icons: it kept failing"] }],
  "map-unpainted-area": [hello, { ...place, area: 10 }, { ...outline, area: 10 }, { ...seen(170), area: 10 }, { ...icons(), area: 10 }],
  setup: [...all, pictures, tap("Ori"), tap("Setup")],
  "setup-hints-on": [...all, pictures, tap("Ori"), tap("Setup"), tap("Hints")],
  "setup-something-missing": [
    { ...hello, stage: 3, off: ["quests: QuestsController", "icons: it kept failing"], stamp: "60112233" },
    { t: "place", doing: "menu" },
    tap("Setup"),
  ],
  ori: [...all, pictures, tap("Ori")],
  "ori-unknown": [hello, place, outline, seen(170), pictures, tap("Ori")],
  "ori-other-save": [hello, ...firstSave, pictures, tap("Ori"), { t: "place", save: 2, doing: "menu" }, of(2, place)],
  "ori-cut-scene": [...all, pictures, tap("Ori"), { t: "place", doing: "scene" }],
  quests: [...all, pictures, tap("Quests")],
  "quests-loading": [...all, pictures, tap("Quests"), { t: "place", doing: "loading" }],
  "map-unknown-version": [{ t: "hello", exporter: "0.1.2", stage: 4, off: ["ori: m_ore"], stamp: "60112233" }, ...all.slice(1), pictures],
  "ori-empty": [...all.slice(0, 5), { t: "ori", light: 0, buttons: [1002, 0, 0], slots: 3, shards: [] }, { t: "quests", list: [] }, pictures, tap("Ori")],
  "quests-none": [hello, place, outline, seen(170), icons(), { t: "quests", list: [] }, pictures, tap("Quests")],
  "ori-eight-slots": [
    ...all.slice(0, 5),
    {
      ...ori,
      light: 12400,
      buttons: [1000, 2010, 9999],
      slots: 8,
      shards: [
        [39, 1],
        [8, 2],
        [2, 1],
        [22, 1],
        [34, 1],
        [18, 3],
        [250, 1],
        [1, 1],
      ],
    },
    quests,
    pictures,
    tap("Ori"),
  ],
};
for (const [name, lines] of Object.entries(fixtures))
  writeFileSync(
    join(out, `${name}.jsonl`),
    lines.map((l, i) => JSON.stringify("tap" in l ? l : { t: l.t, v: 1, session: "made-up", seq: i + 1, ...l })).join("\n") + "\n",
  );
console.log(Object.keys(fixtures).length, "fixtures,", cells.length, "rooms");
