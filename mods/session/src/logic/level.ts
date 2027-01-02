import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";
import { flat, type Box, type Spot3 } from "./place.ts";

export type Shapes = TopicData<typeof protocol, "shapes">;
export type Things = TopicData<typeof protocol, "things">;

/** What a shape is, in the order of the numbers in `shapes`. */
const KINDS = [
  "plain",
  "house",
  "street",
  "paved",
  "stairs",
  "rail",
  "ledge",
  "bench",
  "planter",
  "barrier",
  "water",
  "lawn",
  "pole",
  "car",
  "kerb",
  "ramp",
  "statue",
] as const;
export type Kind = (typeof KINDS)[number];

/** A box that stands in the level, in metres on the map. */
export interface Solid {
  kind: Kind;
  x: number;
  y: number;
  /** Half its size along (ax, ay), which is one metre long, and across. */
  a: number;
  b: number;
  ax: number;
  ay: number;
  /** Above the ground around it. What goes on below is cut off. */
  low: number;
  high: number;
  /** Of a house, 0 to 1: the same for parts that belong together. */
  hue?: number;
}
export interface Green {
  x: number;
  y: number;
  /** How far it reaches. */
  r: number;
  /** Above the ground. */
  high: number;
}
export interface Level {
  /** What lies flat, the largest first. */
  ground: readonly Solid[];
  /** What stands on it and can be skated or stepped over, the lowest top first. */
  things: readonly Solid[];
  /** Houses and roofs, in the order they are painted: what is farther up on the map first, and of one house the lowest part first. */
  houses: readonly Solid[];
  /** The bushes, then the trees from the top of the map down. */
  bushes: readonly Green[];
  trees: readonly Green[];
}

/** Square metres. A thing as wide as that, and not much higher than where one skates, is ground: meshes of whole squares have a few steps in them. */
const GROUND_FROM = 200;
const GROUND_HIGH = 4.5;
/** What is thicker than that, or hangs as high, is a house. */
const HOUSE_FROM = 3.2;
const FLAT: ReadonlySet<Kind> = new Set<Kind>(["street", "paved", "lawn"]);
const HOUSE_LIKE: ReadonlySet<Kind> = new Set<Kind>(["plain", "house", "street", "paved", "planter", "ledge", "kerb", "lawn"]);
export function levelOf({ boxes, green }: { boxes: readonly number[]; green: readonly number[] }, things: readonly Spot3[] = []): Level {
  const all: Solid[] = [];
  for (let i = 0; i + 7 < boxes.length; i += 8) {
    const [x, y, high] = flat([boxes[i]!, boxes[i + 1]!, boxes[i + 6]!]);
    const turn = (boxes[i + 4]! * Math.PI) / 1800;
    all.push({
      kind: KINDS[boxes[i + 7]!] ?? "plain",
      ...{ x, y, a: boxes[i + 2]! / 10, b: boxes[i + 3]! / 10, ax: Math.sin(turn), ay: -Math.cos(turn), low: boxes[i + 5]! / 10, high },
    });
  }
  // without marks: as high as most squares and streets are, or else where most of what is large begins
  const flats = all.filter((s) => FLAT.has(s.kind) && s.a * s.b > 1).map((s) => s.high);
  const usual = middle(things.length > 2 ? things.map((t) => t[2]) : flats.length ? flats : all.filter((s) => s.a * s.b > 25).map((s) => s.low));
  /** The ground at a place: as high as the nearest thing the game marks, as towns have hills. */
  const groundAt = (x: number, y: number) => {
    let [at, far] = [usual, Infinity];
    for (const t of things) {
      const d = Math.hypot(t[0] - x, t[1] - y);
      if (d < far) [at, far] = [t[2], d];
    }
    return at;
  };
  const [ground, low, houses]: Solid[][] = [[], [], []];
  for (const s of all) {
    const zero = groundAt(s.x, s.y);
    const [top, thick, area] = [s.high - zero, s.high - s.low, 4 * s.a * s.b];
    const solid = { ...s, low: Math.max(0, Math.min(top, s.low - zero)), high: Math.max(top, Math.min(0.1, thick)) };
    if (FLAT.has(s.kind) && top < GROUND_HIGH + 2 && (thick < 2.5 || area > GROUND_FROM)) ground!.push(solid);
    else if (area > GROUND_FROM && top < GROUND_HIGH && (s.kind === "plain" || s.kind === "house" || s.kind === "kerb")) ground!.push(solid);
    else if (HOUSE_LIKE.has(s.kind) && (top - solid.low > HOUSE_FROM || solid.low > HOUSE_FROM)) houses!.push(solid);
    else low!.push(solid);
  }
  const plants: Green[] = [];
  for (let i = 0; i + 4 < green.length; i += 5) {
    const [x, y, high] = flat([green[i]!, green[i + 1]!, green[i + 4]!]);
    plants.push({ x, y, r: green[i + 2]! / 10, high: high - green[i + 3]! / 10 });
  }
  return {
    ground: ground!.sort((p, q) => q.a * q.b - p.a * p.b),
    things: low!,
    houses: byHouse(houses!),
    bushes: plants.filter((g) => g.high <= 2.5),
    trees: plants.filter((g) => g.high > 2.5).sort((p, q) => p.y - q.y),
  };
}
const middle = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1] ?? 0;
const inside = (x: number, y: number, s: Solid) => Math.abs((x - s.x) * s.ax + (y - s.y) * s.ay) <= s.a && Math.abs((y - s.y) * s.ax - (x - s.x) * s.ay) <= s.b;
const wide = (s: Solid) => Math.abs(s.ax) * s.a + Math.abs(s.ay) * s.b;
const deep = (s: Solid) => Math.abs(s.ay) * s.a + Math.abs(s.ax) * s.b;
const touch = (p: Solid, q: Solid) => Math.abs(p.x - q.x) < wide(p) + wide(q) + 0.4 && Math.abs(p.y - q.y) < deep(p) + deep(q) + 0.4;
const south = (s: Solid) => s.y + deep(s);

/** Parts that stand in each other are one house: windows, walls and roof. */
function byHouse(parts: Solid[]): Solid[] {
  const large = [...parts].sort((p, q) => q.a * q.b - p.a * p.b);
  const groups: { first: Solid; parts: Solid[]; end: number }[] = [];
  for (const s of large) {
    const in_ = groups.find((g) => inside(s.x, s.y, g.first));
    if (in_) in_.parts.push(s);
    else groups.push({ first: s, parts: [s], end: south(s) });
  }
  // one colour for walls of one height that touch, and for what is small beside them
  const tops = groups.map((g) => ({ ...g.first, high: Math.max(...g.parts.map((p) => p.high)) }));
  for (const [i, s] of tops.entries()) {
    const small = s.a * s.b < 40;
    const to = tops.slice(0, i).find((t) => touch(s, t) && (small || Math.abs(s.high - t.high) < 0.2 * t.high + 2));
    const n = Math.sin(s.x * 12.9898 + s.y * 78.233) * 43758.5453;
    s.hue = to?.hue ?? n - Math.floor(n);
    for (const p of groups[i]!.parts) p.hue = s.hue;
  }
  return groups.sort((p, q) => p.end - q.end).flatMap((g) => g.parts.sort((p, q) => p.high - q.high || q.a * q.b - p.a * p.b));
}

/** Around what matters, metres. */
const AROUND = 45;
/**
 * The part of the level one plays in: around all that the game marks. Without marks, around most of the shapes: levels have a
 * town painted around them that nobody reaches.
 */
export function playedIn(level: Level, marks: readonly Spot3[]): Box | undefined {
  if (marks.length > 2) return around(marks.map((m) => m[0]), marks.map((m) => m[1]), 0, AROUND); // prettier-ignore
  const near = [...level.ground, ...level.things].filter((s) => s.a < 60);
  return near.length ? around(near.map((s) => s.x), near.map((s) => s.y), 0.03, 10) : undefined; // prettier-ignore
}
function around(xs: number[], ys: number[], cut: number, more: number): Box {
  const ends = (all: number[]) => (all.sort((a, b) => a - b), [all[Math.floor(all.length * cut)]!, all[Math.ceil(all.length * (1 - cut)) - 1]!] as const);
  const [[left, right], [top, bottom]] = [ends(xs), ends(ys)];
  return { left: left - more, right: right + more, top: top - more, bottom: bottom + more };
}

/** What the game itself marks in a level, as places. */
export interface Mark {
  kind: Things["list"][number]["kind"] | "stop";
  /** Of a challenge and a quest giver: its makers' name, for finding it. Of a stop: what the game's map calls it. */
  name?: string | undefined;
  at: readonly Spot3[];
}
/** Where one stands, of all that is marked: rails and ledges are marked along their top, and that is not the ground. */
export const groundOf = (marks: readonly Mark[]): Spot3[] => marks.flatMap((m) => (m.kind === "rail" || m.kind === "ledge" ? [] : m.at));
export function marksOf(things: Pick<Things, "list">): Mark[] {
  return things.list.flatMap(({ kind, name, points }): Mark[] => {
    const at: Spot3[] = [];
    for (let i = 0; i + 2 < points.length; i += 3) at.push(flat(points.slice(i, i + 3)));
    return at.length ? [{ kind: kind === "way" && name ? "stop" : kind, name, at }] : [];
  });
}

/** For Setup: what was found, or why nothing. */
export function foundText(shapes: Shapes | undefined): string {
  if (!shapes || shapes.state === "waiting") return "not read yet";
  if (shapes.state === "off") return `not read: ${shapes.note ?? "see the log"}`;
  const n = shapes.boxes.length / 8 + shapes.green.length / 5;
  if (shapes.state === "reading") return n ? `reading now, ${n} shapes so far` : "reading now";
  return n ? `${n} shapes${shapes.more ? ", and more than fit here" : ""}` : "nothing to draw in this level";
}
