/** Writes fixtures/: bun scripts/fixtures.ts. All of it is invented: the town, the people, the videos and the missions. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(import.meta.dirname, "../fixtures");
mkdirSync(dir, { recursive: true });
const dice = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed / 2147483648);
/** From metres on the map to the engine's tenths: X up, Y to the right. */
const at = (right: number, down: number, high = 0) => [Math.round(-down * 10), Math.round(right * 10), Math.round(high * 10)];

/* ---- a town */
const KINDS = "plain house street paved stairs rail ledge bench planter barrier water lawn pole car kerb ramp statue".split(" ");
const boxes: number[][] = [];
const green: number[][] = [];
/** width goes to the right, depth down; turned in degrees on the map. */
function box(kind: string, right: number, down: number, width: number, depth: number, low: number, high: number, turned = 0) {
  const [x, y] = at(right, down);
  const turn = (900 + Math.round(turned * 10) + 1800) % 1800;
  boxes.push([x!, y!, Math.round(width * 5), Math.round(depth * 5), turn, Math.round(low * 10), Math.round(high * 10), KINDS.indexOf(kind)]);
}
const tree = (right: number, down: number, r = 2.4, high = 7) => green.push([...at(right, down).slice(0, 2), Math.round(r * 10), 0, Math.round(high * 10)]);
const roll = dice(4);
box("paved", 0, 0, 130, 96, -0.4, 0.1); // the square
box("plain", 22, -14, 46, 36, 0, 1.4); // its raised middle
box("plain", 26, -20, 18, 14, 1.4, 2.3);
box("stairs", 22, 5.2, 24, 2.4, 0, 1.3);
box("stairs", -2.3, -14, 2.4, 16, 0, 1.3);
box("rail", 16, 5.2, 0.1, 3, 0.6, 2);
box("rail", 28, 5.2, 0.1, 3, 0.6, 2);
box("water", -32, -16, 22, 22, 0, 0.7);
box("statue", -56, 30, 3.4, 3.4, 0, 2.6);
for (let i = 0; i < 6; i++) box("bench", -46 + i * 15, 27, 2.8, 0.7, 0, 0.5);
for (let i = 0; i < 4; i++) box("ledge", -8 + i * 17, 37, 9, 1.2, 0, 0.7);
for (let i = 0; i < 7; i++) (box("planter", -54 + i * 17, 43, 2.6, 2.6, 0, 0.5), tree(-54 + i * 17, 43, 2.6 + roll(), 6 + roll() * 3));
box("lawn", -58, -8, 9, 76, 0, 0.2);
for (let i = 0; i < 5; i++) tree(-58, -38 + i * 15, 2.2 + roll(), 7);
box("planter", -35, 14, 32, 13, 0, 0.6);
for (let i = 0; i < 26; i++) tree(-49 + roll() * 28, 9 + roll() * 10, 0.5 + roll() * 0.5, 0.7);
box("ramp", 54, 20, 14, 5, 0, 1.2, 20); // a bank
box("rail", 8, 12, 0.2, 9, 0.4, 0.9, 12);
for (let i = 0; i < 4; i++) box("barrier", 52 + i * 3.1, 34, 2.9, 0.6, 0, 1, i * 3);
for (let i = 0; i < 5; i++) box("pole", -52 + i * 26, 47, 2.2, 0.2, 0, 6);
for (let i = 0; i < 2; i++) box("kerb", 0, i ? 48.4 : -48.4, 130, 0.5, 0, 0.3);
// the houses around it
for (let i = 0; i < 9; i++)
  (box("house", -78 + i * 20, -72, 17, 26 + roll() * 8, 0, 8 + roll() * 40), box("house", -78 + i * 20, 76, 18, 30 + roll() * 6, 0, 7 + roll() * 26));
for (let i = 0; i < 4; i++) (box("house", -94, -40 + i * 26, 28, 22, 0, 9 + roll() * 20), box("house", 96, -40 + i * 26, 30, 22, 0, 12 + roll() * 30));
for (let i = 0; i < 9; i++) box("car", -60 + i * 15 + roll() * 6, 53.5, 4.3, 1.9, 0, 1.5);
boxes.sort((a, b) => a[6]! - b[6]!);
const SHAPES = { level: "Plaza", state: "done", boxes: boxes.flat(), green: green.flat() };

const spot = (name: string, right: number, down: number, high = 0) => ({ kind: "challenge", points: at(right, down, high), name });
const line = (kind: string, ...corners: [number, number, number][]) => ({ kind, points: corners.flatMap((c) => at(...c)) });
const MARKS = {
  level: "Plaza",
  state: "done",
  list: [
    line("rail", [7, 7.6, 0.9], [9, 16.4, 0.9]),
    line("ledge", [0, 4, 1.4], [10, 4, 1.4]),
    line("ledge", [-12.5, 37, 0.7], [-3.5, 37, 0.7]),
    spot("PlazaFountainGapStart", -32, -4),
    spot("PlazaFountainGapEnd", -32, -13),
    spot("Plaza5StairStart", 22, 2, 1.4),
    spot("Plaza5StairEnd", 22, 9),
    spot("LongBench2Start", -16, 26),
    spot("LongBench2End", -8, 26),
    spot("BankToWall", 54, 22),
    spot("HighBlockStart", 30, -28, 2.3),
    spot("HighBlockEnd", 42, -28, 1.4),
    { kind: "shop", points: at(-56, 4) },
    { kind: "quest", points: at(40, 32), name: "Gardener" },
    { kind: "quest", points: at(-52, -34), name: "Filmer" },
    { kind: "quest", points: at(-14, 31), name: "Painter" },
    spot("PlazaFountainLedge1", -40, -6),
    spot("Ann5050Start", 46, 2), // a name that tells everything
    spot("Ann5050End", 52, 2),
    { kind: "way", points: at(60, -40) },
    { kind: "way", points: at(-44, 34), name: "Old Fountain" },
    { kind: "way", points: at(44, 44), name: "Water Street / Skateshop" },
  ],
};

/* ---- who did what where */
const WHO = ["Ann Example", "Bo Sample", "Cy Madeup", "Dee Fiction", "Eli Nobody", "Fay Invented"];
const WHAT = ["Kickflip", "Switch Heelflip", "Fs 50-50", "Nollie Bs Tailslide", "360 Flip", "Fakie Varial Flip", "Ollie", "Bs Noseblunt Slide"];
const VIDEO = ["First Tape", "Second Tape, 1999", "Wet Concrete", "Out of Order"];
const trick = (id: string, level: string, route: [string, string][] | undefined, n: number, what = WHAT[n % WHAT.length]!) => {
  const [who, video] = [WHO[(n * 5) % WHO.length]!, VIDEO[(n * 3) % VIDEO.length]!];
  return { id, level, title: `${who} - ${video}`, text: `${who} - ${what} - ${video}`, ...(route && { route }) };
};
const many = (level: string, name: string, n: number, route: [string, string] | undefined, from = 0) =>
  Array.from({ length: n }, (_, i) => trick(`HC_${level}_${name}_${i}`, level, route && [route], from + i));
const TRICKS = [
  ...many("Plaza", "Fountain", 16, ["PlazaFountainGapStart", "PlazaFountainGapEnd"]),
  ...many("Plaza", "Stair", 7, ["Plaza5StairStart", "Plaza5StairEnd"], 3),
  ...many("Plaza", "Bench", 3, ["LongBench2Start", "LongBench2End"], 5),
  ...many("Plaza", "Bank", 1, ["BankToWall", "BankToWall"], 6),
  trick("HC_Long", "Plaza", [["HighBlockStart", "HighBlockEnd"]], 2, "Switch Frontside 180 Double Heelflip, Fakie Backside Noseblunt Slide, Bigspin Out"),
  ...many("Plaza", "Told", 1, ["Ann5050Start", "Ann5050End"], 0),
  ...many("Plaza", "Line", 4, undefined, 1),
  ...many("Harbour", "Crane", 9, ["CraneLedgeStart", "CraneLedgeEnd"], 4),
  ...many("Harbour", "Kerb", 5, ["RedKerb", "RedKerb"], 2),
  ...many("OldTown", "Church", 12, ["ChurchStepsStart", "ChurchStepsEnd"], 7),
];
const DONE = [
  "HC_Plaza_Fountain_0",
  "HC_Plaza_Fountain_4",
  "HC_Plaza_Fountain_9",
  "HC_Plaza_Bank_0",
  "HC_Plaza_Stair_2",
  "HC_Plaza_Line_1",
  "HC_Harbour_Kerb_3",
];

const TASKS = [
  {
    id: "QD_Side",
    title: "Paint the Kerb",
    text: "The paint is still wet.",
    level: "Harbour",
    steps: [{ done: false, now: true, text: "Slide the red kerb: {CURRENTCOUNT} of 3", from: "RedKerb", to: "RedKerb" }],
  },
  {
    id: "QD_Garden",
    title: "The Gardener's Shortcut",
    text: "Somebody at the trees knows a faster way over the steps, and wants to see it done.",
    level: "Plaza",
    tracked: true,
    steps: [
      { done: true, text: "Talk to the gardener", giver: "Gardener" },
      { done: false, now: true, text: "Get over the steps without touching them", from: "Plaza5StairStart", to: "Plaza5StairEnd" },
      { done: false, text: "Go back and talk to the gardener", giver: "Gardener" },
    ],
  },
  {
    id: "QD_Film",
    title: "One More Take",
    level: "Plaza",
    steps: [{ done: false, now: true, giver: "Filmer" }, { done: false, text: 'Press <button key="Film"/> and roll' }, { done: false }], // prettier-ignore
  },
];

const OFFERS = [
  { id: "QD_Chalk", giver: "Painter", title: "Chalk Marks", text: "Find the three marks somebody left on the square.", level: "Plaza" },
  { id: "QD_Chalk2", giver: "Painter", title: "More Chalk Than Sense", level: "Plaza" },
  { id: "QD_Bank", giver: "Gardener", title: "Mind the Flowers", text: "Ride the bank without leaving tracks.", level: "Plaza" },
];

/* ---- the way he came */
type P = [number, number, number, 0 | 1 | 2 | 3, 1?];
function ride(corners: [number, number, number][], how: P[3] = 0): P[] {
  const points: P[] = [];
  corners.slice(1).forEach(([x1, y1, z1], i) => {
    const [x0, y0, z0] = corners[i]!;
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n;
      const p = at(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(points.length / 4) * 0.5, z0 + (z1 - z0) * t);
      points.push([p[0]!, p[1]!, p[2]!, how]);
    }
  });
  return points;
}
const tail = [...ride([[-22, 14, 0], [-10, 20, 0]]), ...ride([[-10, 20, 0], [-5, 20, 0]], 1).slice(1), ...ride([[-5, 20, 0], [12, 19, 0]]).slice(1)].slice(-40); // prettier-ignore
const WAY = { run: "1a2b-3c4d", level: "Plaza", n: tail.length, at: tail.at(-1)!.slice(0, 3), dir: 88, points: tail.map((p, i) => (i ? p : [...p, 1])) };

/* ---- situations */
const OK = { attached: "ok", tables: "ok", game: "ok", skater: "ok", map: "ok", tasks: "ok", spots: "ok", calls: 180, kb: 90, slowest: 3 };
const HELLO = { exporter: "0.3.1", game: "Steam, September 2026", known: true };
const NAMES = [["Plaza", "ABC - Brick Plaza"], ["Harbour", "ABC - The Harbour"], ["OldTown", "XYZ - Old Town"]].map(([level, name]) => ({ level, name })); // prettier-ignore
const FULL: Record<string, object | null> = {
  hello: HELLO,
  steps: OK,
  status: { stage: "playing" },
  levels: { list: NAMES },
  place: { level: "Plaza", name: "ABC - Brick Plaza" },
  way: WAY,
  tasks: { state: "done", list: TASKS, offers: OFFERS },
  done: { state: "done", list: DONE },
  tricks: { state: "done", list: TRICKS },
  things: MARKS,
  shapes: SHAPES,
};
type Extra = { tap: string } | { wait: number } | { topic: string; body: object };
function write(name: string, change: Record<string, object | null> = {}, extra: Extra[] = []) {
  let seq = 0;
  const say = (topic: string, body: object) => JSON.stringify({ t: topic, v: 1, session: "s1", seq: ++seq, ...body });
  const lines = Object.entries({ ...FULL, ...change }).flatMap(([topic, body]) => (body ? [say(topic, body)] : []));
  for (const x of extra) lines.push("topic" in x ? say(x.topic, x.body) : JSON.stringify(x));
  writeFileSync(join(dir, `${name}.jsonl`), `${lines.join("\n")}\n`);
}
const tap = (...buttons: string[]) => buttons.map((b) => ({ tap: b }));
const NOTHING = { way: null, tasks: null, done: null, tricks: null, things: null, shapes: null, levels: null, place: null };
const START = { ...NOTHING, status: { stage: "starting" }, hello: { exporter: "0.3.1" } };
const WAITING = { attached: "waiting", tables: "waiting", game: "waiting", skater: "waiting", map: "waiting", tasks: "waiting", spots: "waiting" };
const READING = {
  steps: { ...OK, map: "waiting", tasks: "waiting", spots: "waiting" },
  tasks: { state: "reading", list: TASKS.map(({ id, tracked }) => ({ id, tracked, steps: [] })) },
  done: null,
  tricks: null,
  things: { level: "Plaza", state: "reading", list: [] },
  shapes: { level: "Plaza", state: "reading", boxes: [], green: [] },
};
const OFF_NOTE = "a field that is needed is not in this version; see the log";
const OFF = {
  steps: { ...OK, map: "failed", tasks: "failed", spots: "failed", note: OFF_NOTE },
  tasks: { state: "off", note: "the profile is not built as expected", list: [] },
  done: { state: "off", note: "the profile is not built as expected", list: [] },
  tricks: { state: "off", note: "the game's list of challenges was not found", list: [] },
  things: { level: "Plaza", state: "off", note: OFF_NOTE, list: [] },
  shapes: { level: "Plaza", state: "off", note: OFF_NOTE, boxes: [], green: [] },
};

write("starting", { ...START, steps: WAITING });
write("menu", { ...NOTHING, status: { stage: "menu" }, steps: { ...WAITING, attached: "ok", tables: "ok", game: "ok" } });
write("unsupported", {
  ...NOTHING,
  status: { stage: "unsupported" },
  hello: { exporter: "0.3.1", game: "12345678", known: false },
  steps: { ...WAITING, skater: "failed" },
});
write("stopped", { ...NOTHING, status: { stage: "stopped" } });
write("map");
write("map-closer", {}, tap("Closer", "Closer"));
write("map-far", {}, tap("Farther", "Farther", "Farther", "Farther"));
write("map-pin", {}, tap("Pin this place"));
write("map-pin-remove", {}, tap("Pin this place", "Remove"));
write("map-task", {}, tap("Tasks", "On the map"));
write("map-offer", {}, tap("Farther", "Mission to get: Chalk Marks"));
write("map-task-away", { way: { ...WAY, at: at(-52, 40), points: [[...at(-52, 40), 0]], n: 1 } });
write("map-no-offers", { tasks: { state: "done", list: TASKS } });
write("map-reading", READING);
write("map-off", OFF);
write("map-partly", { ...READING, things: { ...MARKS, state: "reading" }, shapes: { ...SHAPES, state: "reading", boxes: SHAPES.boxes.slice(0, 8 * 60) }, status: { stage: "playing", waits: 70 } }); // prettier-ignore
write("map-menu", { status: { stage: "menu" } });
write("map-replay", { status: { stage: "replay" } });
write("map-custom", { place: { level: "My_Very_Long_Custom_Downtown_Plaza_Map_v12" }, way: { ...WAY, level: "My_Very_Long_Custom_Downtown_Plaza_Map_v12" }, things: { level: "My_Very_Long_Custom_Downtown_Plaza_Map_v12", state: "done", list: [] }, shapes: { ...SHAPES, level: "My_Very_Long_Custom_Downtown_Plaza_Map_v12" } }); // prettier-ignore
write("tasks", {}, tap("Tasks"));
write("tasks-none", { tasks: { state: "done", list: [] } }, tap("Tasks"));
write("tasks-reading", READING, tap("Tasks"));
write("tasks-off", OFF, tap("Tasks"));
write(
  "tasks-many",
  {
    tasks: {
      state: "done",
      saves: true,
      list: Array.from({ length: 18 }, (_, i) => ({
        ...TASKS[i % 3]!,
        id: `QD_${i}`,
        tracked: i === 4,
        title: i % 4 ? `${TASKS[i % 3]!.title} ${i}` : "Everybody Who Was There Says It Can Not Be Done Before The Rain Comes",
        ...(i % 5 === 3 && { level: undefined }),
      })),
    },
  },
  tap("Tasks"),
);
write("spots", {}, tap("Spots"));
write("spots-reading", READING, tap("Spots"));
write("spots-off", OFF, tap("Spots"));
write("spots-other-level", { place: { level: "Mill", name: "The Mill" }, way: null, things: null, shapes: null }, tap("Spots"));
write("spots-elsewhere", {}, tap("Spots", "The Harbour, 1 of 14"));
write("spot", {}, tap("Spots", "Show spots", "Plaza fountain gap, 3 of 16"));
write("spot-revealed", {}, tap("Spots", "Show spots", "Plaza fountain gap, 3 of 16", "Reveal"));
write("spot-long", {}, tap("Spots", "Reveal tricks", "High block, 0 of 1"));
write("spot-told", {}, tap("Spots", "Show spots", "Spot, 0 of 1", "Reveal"));
write("spot-done", {}, tap("Spots", "Show spots", "Bank to wall, 1 of 1"));
write("spot-on-map", {}, tap("Spots", "Show spots", "Plaza fountain gap, 3 of 16", "On the map"));
write("trick-done", {}, [
  { tap: "Map" }, // so that the page saw what was done before
  { topic: "done", body: { state: "done", list: [...DONE, "HC_Plaza_Stair_5"] } },
]);
write("setup", {}, tap("Setup"));
write("setup-slow", { ...READING, status: { stage: "playing", waits: 70 } }, tap("Setup"));
write("setup-clear", {}, tap("Setup", "Clear maps and pins"));
write("setup-trouble", { ...OFF, hello: { exporter: "0.3.1", game: "12345678", known: false } }, tap("Setup"));

const SEEN = { boxes: SHAPES.boxes, green: SHAPES.green, things: MARKS.list };
const store = {
  "session.levels": [{ level: "Plaza", name: "Brick Plaza", size: JSON.stringify(SEEN).length }],
  "session.level.Plaza": SEEN,
  "session.book": { tricks: TRICKS, done: DONE, tasks: TASKS, names: Object.fromEntries(NAMES.map((n) => [n.level, n.name])) },
  "session.pins": { Plaza: [{ id: 1, at: [5, 14, 0], name: "Rail" }, { id: 2, at: [-12, 24, 0], name: "Spot 1" }] }, // prettier-ignore
};
const telling = (spots: string) => ({ "session.settings": { spots } });
const variants = {
  "show-spots": {
    store: { ...telling("show"), "session.pins": store["session.pins"] },
    fixtures: ["map", "map-far", "map-closer", "map-no-offers", "spots", "spots-elsewhere", "trick-done", "setup"],
  },
  reveal: { store: telling("reveal"), fixtures: ["map-far", "spots", "spot"] },
  "seen-before": {
    store: { ...store, ...telling("show") },
    fixtures: ["starting", "unsupported", "stopped", "map-reading", "map-partly", "tasks-reading", "tasks-off", "spots-reading"],
  },
};
writeFileSync(join(dir, "variants.json"), `${JSON.stringify(variants)}\n`);
