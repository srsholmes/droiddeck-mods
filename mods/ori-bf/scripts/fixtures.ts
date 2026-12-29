/**
 * Writes fixtures/*.jsonl: bun scripts/fixtures.ts
 * The rooms, places, numbers and texts are made up; only the areas' and abilities' ids are the game's. Nothing here was
 * recorded from the running game yet.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { skillTextures } from "../src/data/abilities.ts";

const out = join(import.meta.dirname, "../fixtures");
mkdirSync(out, { recursive: true });

/** Always the same "random" numbers. */
let state = 7;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647;

/** Caves on a grid with crooked walls; the digit is the area. */
const plan = [
  "..1111....111...2222.", //
  ".111111.111111..22.2.",
  "111..1111.1111.222222",
  "11....11111..11122..2",
  ".1111..11..11111.2222",
  "..111111.1111....22..",
];
const [LEFT, TOP, WIDE, HIGH] = [-300, 100, 34, 30];
const corner = plan
  .concat("")
  .map((_, r) => Array.from({ length: 22 }, (_, c) => [LEFT + (c + (random() - 0.5) * 0.5) * WIDE, TOP - (r + (random() - 0.5) * 0.5) * HIGH] as const));
const tenths = (n: number) => Math.round(n * 10);
const areaOf = (digit: string) => {
  const rooms: { x: number; y: number; shape: number[] }[] = [];
  plan.forEach((line, r) =>
    [...line].forEach((cell, c) => {
      if (cell !== digit) return;
      const shape = [corner[r]![c]!, corner[r]![c + 1]!, corner[r + 1]![c + 1]!, corner[r + 1]![c]!].flatMap(([x, y]) => [tenths(x), tenths(y)]);
      rooms.push({ x: LEFT + (c + 0.5) * WIDE, y: TOP - (r + 0.5) * HIGH, shape });
    }),
  );
  return rooms;
};
const [glades, grove] = [areaOf("1"), areaOf("2")];
const boxOf = (rooms: typeof glades) => {
  const [xs, ys] = [0, 1].map((k) => rooms.flatMap((r) => r.shape.filter((_, i) => i % 2 === k)));
  return [Math.min(...xs!), Math.min(...ys!), Math.max(...xs!), Math.max(...ys!)];
};

const A = "sunkenGlades";
const B = "hollowGrove";
const spot = glades.find((r) => r.x > -80 && r.y < 20)!;
const area = (id: string, name: string | undefined, rooms: typeof glades) => ({ id, name, box: boxOf(rooms), rooms: rooms.map((r) => r.shape) });
const world = { t: "world", areas: [area(A, "Quiet Hollows", glades), area(B, "Lantern Grove", grove)] };
const digits = (rooms: typeof glades, reach: number) =>
  rooms.map((r) => { const far = Math.hypot(r.x - spot.x, r.y - spot.y); return far < reach ? "2" : far < reach + 45 ? "1" : "0"; }).join(""); // prettier-ignore
const seen = (reach: number, done = 47) => ({
  t: "seen",
  areas: [
    { id: A, rooms: digits(glades, reach), done },
    { id: B, rooms: digits(grove, reach - 40), done: 5 },
  ],
});

const [TAKEN, SHOWN] = [1, 2];
/** kind, how many, how many of them taken */
const things: [number, number, number][] = [
  [11, 2, 1],
  [12, 3, 1],
  [14, 5, 2],
  [0, 6, 4],
  [18, 1, 0],
  [17, 12, 5],
  [1, 1, 0],
  [2, 3, 0],
  [4, 2, 0],
  [8, 1, 0],
  [10, 1, 0],
  [13, 1, 0],
  [22, 1, 0],
];
const scatter = (rooms: typeof glades, reach: number, list: typeof things, markers: boolean) => {
  let at = 3;
  return list.flatMap(([kind, count, taken]) =>
    Array.from({ length: count }, (_, i) => {
      at = (at + 11) % rooms.length;
      const r = rooms[at]!;
      const near = Math.hypot(r.x - spot.x, r.y - spot.y) < reach;
      return [kind, tenths(r.x + (random() - 0.5) * 14), tenths(r.y + (random() - 0.5) * 12), i < taken ? TAKEN : near && markers ? SHOWN : 0];
    }),
  );
};
const icons = (reach: number, list = things, markers = true) => ({
  t: "icons",
  areas: [
    { id: A, list: scatter(glades, reach, list, markers) },
    { id: B, list: scatter(grove, reach - 40, things.slice(0, 6), markers) },
  ],
});

const hello = { t: "hello", exporter: "0.1.0", game: "1096284", stamp: "715acb83c1ba" };
const status = (stage: string, more: object = {}) => ({ t: "status", stage, off: [], slowMs: 1, slowWhat: "icons", ...more });
const place = { t: "place", doing: "play", area: A, x: tenths(spot.x + 4), y: tenths(spot.y - 6), soulX: tenths(spot.x - 40), soulY: tenths(spot.y - 4) };
const goal = { t: "goal", text: "Find the #Old Lantern#!", at: [[grove[3]!.x * 10, grove[3]!.y * 10].map(Math.round)] };
const ori = { t: "ori", maxHealth: 20, maxEnergy: 40, keystones: 2, mapstones: 1, points: 3, cells: 9, level: 7, xp: 214, xpNext: 420, deaths: 23, minutes: 187, done: 31, hard: false }; // prettier-ignore

const word = ["Amber", "Quick", "Deep", "Silver", "Gentle", "Bold", "Hidden", "Wide", "Bright", "Last"];
const thing = { utility: "Sense", energy: "Breath", combat: "Spark" };
const ids = Object.keys(skillTextures).map(Number);
const lane = (kind: keyof typeof thing, from: number) => ({
  kind,
  skills: word.map((w, i) => ({
    id: ids[from + i]!,
    name: `${w} ${thing[kind]}`,
    text: i % 3 ? `Makes the #${thing[kind]}# a little better and lasts for longer` : `Hold [SpiritFlame] near something to try the #${thing[kind]}#`,
    cost: 1 + Math.floor(i / 3),
    hard: 2 + Math.floor(i / 3),
    needs: i ? [ids[from + i - 1]!, ...(i === 4 ? [2] : [])] : [],
  })),
});
const tree = { t: "tree", lanes: [lane("energy", 0), lane("utility", 10), lane("combat", 20)] };
const names: Record<number, string> = { 15: "Little Flame", 3: "Wall Hop", 2: "Big Flame", 5: "Second Hop", 0: "Bounce", 4: "Thud", 14: "Feather", 12: "Climb", 8: "High Hop", 50: "Rush", 51: "Glow" }; // prettier-ignore
const wells = [
  { id: "a", name: "Hollow", at: [tenths(spot.x + 60), tenths(spot.y + 28)] },
  { id: "b", name: "Lantern", at: [tenths(grove[6]!.x), tenths(grove[6]!.y)] },
];
const have = (moves: number[], skills: number, story: string[]) => ({
  t: "have",
  abilities: [...moves, ...[0, 10, 20].flatMap((from, l) => ids.slice(from, from + skills - l))],
  moves: moves.map((id) => ({ id, name: names[id]!, text: `Hold [Grab] and let go to use the #${names[id]}#` })),
  story,
  wells: wells.slice(0, moves.length > 1 ? 2 : 0),
});
const pictures = { t: "pictures", art: false, maps: [], failed: [] };

type Line = { t?: string; tap?: string; wait?: number } & Record<string, unknown>;
function write(name: string, ...lines: Line[]) {
  let seq = 0;
  const text = lines.map((l) => {
    if (l.t === undefined) return JSON.stringify(l);
    const { t, ...rest } = l;
    return JSON.stringify({ t, v: 1, session: name, seq: ++seq, ...rest });
  });
  writeFileSync(join(out, `${name}.jsonl`), `${text.join("\n")}\n`);
}

const middle = have([15, 3, 2, 5, 0, 4], 4, ["waterVein", "waterPurified"]);
const game: Line[] = [hello, status("playing"), place, world, seen(110), icons(110), goal, ori, middle, tree, pictures];
const without = (...topics: string[]) => game.filter((l) => !topics.includes(l.t!));
const but = (...changed: Line[]) => [...without(...changed.map((l) => l.t!)), ...changed];

write("start-1-nothing-yet", hello, status("starting"));
write("start-2-title-screen", hello, status("menu"), { t: "place", doing: "title" }, { tap: "Setup" }, { tap: "Map" });
write("start-3-first-scene", hello, status("menu"), { t: "place", doing: "scene" });
write("start-4-loading-a-save", hello, status("menu"), { t: "place", doing: "loading" });
/** From the map: turn the hints on in Setup and come back. */
const hintsOn = [{ tap: "Ori" }, { tap: "Setup" }, { tap: "Hints" }, { tap: "Map" }];
write("map", ...game);
write("map-hints-on", ...game, ...hintsOn);
write("map-life-cells", ...game, ...hintsOn, { tap: "Life cells: 1 left" });
write("map-show-the-rest", ...game, ...hintsOn, { tap: "Spirit light: 7 left" }, { tap: "Show the rest" });
write("map-without-markers", ...but(icons(110, things, false)), ...hintsOn, { tap: "Keystones: 2 left" });
write("map-few-rooms", ...but(seen(20, 2), icons(20), have([15], 0, []), { ...place, soulX: undefined, soulY: undefined }));
write("map-nothing-left", ...but(seen(999, 100), icons(999, [[17, 4, 4]])));
write("map-hints-on-nothing-left", ...but(seen(999, 100), icons(999, [[17, 4, 4]])), ...hintsOn);
write("map-loading-another-save", ...game, { tap: "Map" }, { t: "place", doing: "loading" });
write("map-outside", ...game, { tap: "Map" }, { t: "place", doing: "play" });
write("map-only-the-place", hello, status("playing"), place, pictures);
write("map-icons-not-read", ...but(status("playing", { off: ["icons", "goal"], error: "icons is off: MissingFieldException: Icon" })));
write("map-rooms-not-read", ...without("world", "seen"), status("playing", { off: ["map", "rooms"] }));
write("map-unknown-version", { ...hello, game: undefined, stamp: "0123456789ab" }, ...without("hello"));
write("skills", ...game, { tap: "Skills" });
write("skills-learned", ...game, { tap: "Skills" }, { tap: "Quick Sense" });
write("skills-needs", ...game, { tap: "Skills" }, { tap: "Gentle Breath" });
write("skills-hard-none", ...but({ ...ori, hard: true, points: 0 }, have([15], 0, [])), { tap: "Skills" }, { tap: "Amber Spark" });
write("skills-level-0", ...but({ ...ori, level: 0, points: 0 }), { tap: "Skills" });
write("skills-not-there-yet", ...without("tree"), { tap: "Skills" });
write("ori", ...game, { tap: "Ori" });
write("ori-everything", ...but(
  { ...ori, maxHealth: 60, maxEnergy: 150, cells: 33, level: 20, xp: 12999, xpNext: 13000, deaths: 1204, minutes: 5999, done: 100, keystones: 12, mapstones: 9 },
  have(Object.keys(names).map(Number), 10, ["waterVein", "gumonSeal", "sunstone", "waterPurified", "windRestored", "warmthReturned"]),
), { tap: "Ori" }); // prettier-ignore
write("ori-a-move", ...game, { tap: "Ori" }, { tap: "Bounce" });
write("ori-at-the-start", ...but({ t: "ori", maxHealth: 12, keystones: 0, mapstones: 0, points: 0, cells: 0, level: 0, xp: 5, xpNext: 25, deaths: 0, minutes: 3, done: 0 }, have([], 0, [])), { tap: "Ori" }); // prettier-ignore
write("ori-unknown", ...without("ori", "have"), { tap: "Ori" });
write("setup", ...but({ ...pictures, art: false, maps: [], failed: ["art"] }), { tap: "Ori" }, { tap: "Setup" });
write("setup-hints-on", ...game, { tap: "Ori" }, { tap: "Setup" }, { tap: "Hints" });
write("setup-something-missing", { ...hello, game: undefined }, ...without("hello"), status("playing", { off: ["icons", "skill tree"], slowMs: 14, error: "icons is off: MissingFieldException: Field not found: RuntimeWorldMapIcon.Icon" }), { tap: "Ori" }, { tap: "Setup" }); // prettier-ignore
write("map-nothing-known", ...but(icons(-61)));
