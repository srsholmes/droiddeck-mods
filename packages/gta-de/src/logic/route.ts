import type { Roads } from "../files.ts";
import { distance, type Pose, type Spot } from "./geo.ts";

/** Driving against a one-way street costs this many times its length: only when the way round is much longer. */
const AGAINST = 4;
/** Alleys, drives and car parks. */
const OFF = 1.5;
/** Metres a turn on the spot is worth. */
const TURN = 60;
/** Farther from any road than this, or higher above it, the way by road says nothing. */
const FAR = 120;
const HIGH = 25;
/** A goal this near is walked to when the way by road is this many times longer: a car across the street, not round the block. */
const NEAR = 60;
const ROUND = 3;
/** Metres beside the known way that still count as being on it. */
const BESIDE = 25;
/** How far along the known way to look for you, and how far once you were found on it: it may come back past here later. */
const AHEAD = 300;
const ON = 10;
const NEXT = 60;
/** Being this much farther along the known way counts like being a metre farther from it: of two bits as near, the first. */
const LATER = 0.1;
/** Metres above or below the known way that make it another road: a flyover, or the air. */
const LEVEL = 10;
/** Who is, or wants to go, farther from any road than BESIDE takes a footpath that is within this many metres ... */
const PATH = 20;
/** ... to where it comes to a pavement, and the drive starts or ends there: this near the middle of a road, and about as high. */
const PAVEMENT = 10;
const KERB = 4;
/** This much higher or lower than the road beside it, a yard is not simply driven into. */
const STEP = 3;
/** Longer walks are left to the straight line. */
const WALK = 150;

/** Numbers for each way in `lines`. */
const FIELDS = 5;

interface Step {
  to: number;
  cost: number;
}
interface Way {
  from: number;
  to: number;
  metres: number;
  /** Cost of a metre there and back. */
  there: number;
  back: number;
  /** Which connected part of the network it is in. */
  part: number;
}
export interface Network {
  places: Roads["places"];
  ways: Way[];
  /** For each way where it starts, its run to the east and north, and that run's length squared. Off the road every message goes through all of them. */
  lines: Float64Array;
  /** Way.part of each way, for the same loops. */
  parts: Int32Array;
  /** Room for a search, used again by each: a megabyte of new lists with every message makes the web view stop to clean up. */
  room: { limit: Float64Array; cost: Float64Array; came: Int32Array };
  steps: Step[][];
  /** The footpaths, a network of their own. Yards and drives are only in there. */
  paths?: { places: Roads["places"]; steps: Step[][] };
  /** Whether a building stands between two places. */
  walled?: (a: Spot, b: Spot) => boolean;
}
type High = Spot & { z: number };
export interface Route {
  /** From the road beside you to the road beside the goal, with the footpaths out of a yard and into one. */
  points: High[];
  /** All of it, with the bits off the road at both ends. */
  metres: number;
  /** The bit from the last point to the goal. */
  beyond: number;
}

export function network({ places, ways: all }: Roads, paths?: Roads, walled?: Network["walled"]): Network {
  const steps: Step[][] = places.map(() => []);
  const ways: Way[] = [];
  for (const { from, to, there, back } of all) {
    const [a, b] = [places[from]!, places[to]!];
    if (a.water || b.water) continue;
    const metres = distance(a, b);
    const base = a.off || b.off ? OFF : 1;
    const known = there + back > 0;
    const way = { from, to, metres, there: base * (known && !there ? AGAINST : 1), back: base * (known && !back ? AGAINST : 1), part: -1 };
    ways.push(way);
    steps[from]!.push({ to, cost: metres * way.there });
    steps[to]!.push({ to: from, cost: metres * way.back });
  }
  const part = places.map(() => -1);
  for (const [i] of places.entries()) {
    if (part[i]! >= 0) continue;
    const open = [i];
    part[i] = i;
    for (let at = open.pop(); at !== undefined; at = open.pop()) for (const { to } of steps[at]!) if (part[to]! < 0) ((part[to] = i), open.push(to));
  }
  for (const w of ways) w.part = part[w.from]!;
  const lines = new Float64Array(ways.length * FIELDS);
  for (const [i, { from, to }] of ways.entries()) {
    const [a, b] = [places[from]!, places[to]!];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    lines.set([a.x, a.y, dx, dy, dx * dx + dy * dy], i * FIELDS);
  }
  const room = { limit: new Float64Array(places.length), cost: new Float64Array(places.length), came: new Int32Array(places.length) };
  return {
    places,
    ways,
    lines,
    parts: Int32Array.from(ways, (w) => w.part),
    room,
    steps,
    walled,
    paths: paths && { places: paths.places, steps: onFoot(paths) },
  };
}
function onFoot({ places, ways }: Roads): Step[][] {
  const steps: Step[][] = places.map(() => []);
  for (const { from, to } of ways) {
    const cost = distance(places[from]!, places[to]!);
    (steps[from]!.push({ to, cost }), steps[to]!.push({ to: from, cost }));
  }
  return steps;
}

/** The nearest point of a to b, and how far along it is, 0 to 1. */
function nearest(p: Spot, a: Spot, b: Spot): Spot & { along: number; off: number } {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const long = dx * dx + dy * dy;
  const along = long ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / long)) : 0;
  const spot = { x: a.x + dx * along, y: a.y + dy * along };
  return { ...spot, along, off: distance(p, spot) };
}
/** nearest().off of a way, squared, without making anything: San Andreas has tens of thousands of ways. */
function offSquared(lines: Float64Array, way: number, { x, y }: Spot): number {
  const i = way * FIELDS;
  const px = x - lines[i]!;
  const py = y - lines[i + 1]!;
  const dx = lines[i + 2]!;
  const dy = lines[i + 3]!;
  const long = lines[i + 4]!;
  const along = long ? Math.max(0, Math.min(1, (px * dx + py * dy) / long)) : 0;
  const ox = px - dx * along;
  const oy = py - dy * along;
  return ox * ox + oy * oy;
}
/** 1 when the heading is that of going from a to b, -1 when it is the opposite, 0 when unknown. */
function facing({ heading }: Pose, a: Spot, b: Spot): number {
  const long = distance(a, b);
  if (heading === undefined || !long) return 0;
  const h = (heading * Math.PI) / 180;
  return (Math.sin(h) * (b.x - a.x) + Math.cos(h) * (b.y - a.y)) / long;
}

/** A place on the way from a to b. */
const between = (a: High, b: High, along: number): High => ({ x: a.x + (b.x - a.x) * along, y: a.y + (b.y - a.y) * along, z: a.z + (b.z - a.z) * along });
/** Whether going straight to the goal makes more sense: it is as near as the road, or just across the street. */
const pointless = (metres: number, offRoad: number, straight: number) => offRoad >= straight || (straight < NEAR && metres > ROUND * straight);

type Foot = High & { way: Way; along: number; off: number; score: number };
/** The best road beside a place, for each connected part of the network. */
function feet({ places, ways, lines, parts, room }: Network, p: Pose & { z?: number }): Map<number, Foot> {
  const best = new Map<number, Foot>();
  // the best score of each part, squared: nearly all ways are passed over by this alone
  const limit = room.limit.fill(Infinity);
  for (let i = 0; i < parts.length; i++) {
    if (offSquared(lines, i, p) >= limit[parts[i]!]!) continue;
    const way = ways[i]!;
    const known = best.get(way.part);
    const [a, b] = [places[way.from]!, places[way.to]!];
    const at = nearest(p, a, b);
    const { z } = between(a, b, at.along);
    let score = at.off;
    // of two roads one above the other, the one at your height
    if (p.z !== undefined) score += 3 * Math.max(0, Math.abs(p.z - z) - 4);
    // of the two sides of an avenue, the one that goes your way
    const face = facing(p, a, b);
    if ((face > 0.5 && way.there >= AGAINST) || (face < -0.5 && way.back >= AGAINST)) score += 20;
    if (!known || score < known.score) (best.set(way.part, { ...at, z, way, score }), (limit[way.part] = score * score));
  }
  return best;
}

/**
 * The shortest footpath from a pavement to a place off the road, such as a house in a yard: the nearest road may run behind it.
 * Only when a building or a slope is in between. Over a lawn or a beach the games go straight from the nearest road too.
 */
function pathTo({ places, ways, lines, parts, paths, walled }: Network, goal: Spot & { z?: number }, beside: Foot): High[] | undefined {
  if (!paths || beside.off <= BESIDE) return undefined;
  if (!walled?.(beside, goal) && Math.abs((goal.z ?? beside.z) - beside.z) <= STEP) return undefined;
  // Only the roads a walk can reach: looking at all of them for each place of a path takes long in San Andreas.
  // And only those of the part you drive in: the tracks of Vice City's golf course lead nowhere else.
  const around = ways.filter((_, i) => parts[i] === beside.way.part && offSquared(lines, i, goal) <= (WALK + PAVEMENT) ** 2);
  const cost = new Map<number, number>();
  const before = new Map<number, number>();
  const heap = new Heap();
  const reach = (i: number, c: number, from: number) => {
    if (c > WALK || c >= (cost.get(i) ?? Infinity)) return;
    (cost.set(i, c), before.set(i, from));
    heap.push(i, c);
  };
  for (let i = 0; i < paths.places.length; i++) {
    const p = paths.places[i]!;
    if (Math.abs(p.x - goal.x) <= PATH && distance(p, goal) <= PATH && Math.abs(p.z - (goal.z ?? p.z)) <= LEVEL) reach(i, distance(p, goal), -1);
  }
  for (let at = heap.pop(); at; at = heap.pop()) {
    const { i, rank } = at;
    if (rank > cost.get(i)!) continue; // reached by a shorter way since
    const p = paths.places[i]!;
    const pavement = around.some((w) => {
      const [a, b] = [places[w.from]!, places[w.to]!];
      const road = nearest(p, a, b);
      return road.off <= PAVEMENT && Math.abs(between(a, b, road.along).z - p.z) <= KERB;
    });
    if (pavement) {
      const way: High[] = [];
      for (let j = i; j >= 0; j = before.get(j)!) way.push({ x: paths.places[j]!.x, y: paths.places[j]!.y, z: paths.places[j]!.z });
      return way;
    }
    for (const { to, cost: c } of paths.steps[i]!) reach(to, rank + c, i);
  }
  return undefined;
}

/** The way by road, or undefined when it makes no sense: in the air, at sea, or when the goal is as near as the road. */
export function findRoute(net: Network, me: Pose & { z?: number }, goal: Spot): Route | undefined {
  const [mine, theirs] = [feet(net, me), feet(net, { x: goal.x, y: goal.y })];
  const pick = (far: number) => {
    let ends: [Foot, Foot] | undefined;
    for (const [part, a] of mine) {
      const b = theirs.get(part)!;
      if (a.off <= far && (!ends || a.score + b.off < ends[0].score + ends[1].off)) ends = [a, b];
    }
    return ends;
  };
  const ends = pick(FAR) ?? pick(FAR + WALK);
  if (!ends) return undefined;
  let [start, end] = ends;
  const { part } = start.way;
  const [out, into] = [pathTo(net, me, start), pathTo(net, { x: goal.x, y: goal.y }, end)];
  if (out) start = feet(net, out[0]!).get(part)!;
  if (into) end = feet(net, into[0]!).get(part)!;
  if (start.off > FAR) return undefined;
  const { places, steps } = net;
  // what is left to go without a road or a path
  const before = out ? distance(me, out.at(-1)!) : start.off;
  const beyond = into ? distance(into.at(-1)!, goal) : end.off;
  if ((me.z !== undefined && me.z - start.z > HIGH) || start.off + end.off >= distance(me, goal)) return undefined;

  const face = out ? 0 : facing(me, places[start.way.from]!, places[start.way.to]!);
  const turn = (against: boolean) => (against ? TURN : 0);
  const [onward, backward] = [turn(face < -0.3), turn(face > 0.3)];
  const s = start.way;
  const e = end.way;
  const cost = net.room.cost.fill(Infinity);
  const came = net.room.came.fill(-1);
  const heap = new Heap();
  // Straight to the end. Not distance(): Math.hypot is many times slower, and this runs for every place looked at.
  const ahead = (i: number) => {
    const p = places[i]!;
    const [dx, dy] = [p.x - end.x, p.y - end.y];
    return Math.sqrt(dx * dx + dy * dy);
  };
  const reach = (i: number, c: number, from: number) => {
    if (c >= cost[i]!) return;
    ((cost[i] = c), (came[i] = from));
    heap.push(i, c + ahead(i));
  };
  reach(s.to, onward + (1 - start.along) * s.metres * s.there, -1);
  reach(s.from, backward + start.along * s.metres * s.back, -1);
  // both on the same way: straight along it is one of the choices
  let total = Infinity;
  let last = -1;
  if (s === e) {
    const by = end.along - start.along;
    total = by >= 0 ? onward + by * s.metres * s.there : backward - by * s.metres * s.back;
  }
  for (let at = heap.pop(); at && at.rank < total; at = heap.pop()) {
    const { i } = at;
    if (at.rank > cost[i]! + ahead(i) + 1e-6) continue; // reached cheaper since
    const rest = i === e.from ? end.along * e.metres * e.there : i === e.to ? (1 - end.along) * e.metres * e.back : Infinity;
    if (cost[i]! + rest < total) ((total = cost[i]! + rest), (last = i));
    for (const { to, cost: c } of steps[i]!) reach(to, cost[i]! + c, i);
  }
  if (total === Infinity) return undefined;
  const points: High[] = [{ x: end.x, y: end.y, z: end.z }];
  for (let i = last; i >= 0; i = came[i]!) points.push({ x: places[i]!.x, y: places[i]!.y, z: places[i]!.z });
  points.push({ x: start.x, y: start.y, z: start.z });
  points.reverse();
  if (out) points.unshift(...out.reverse());
  if (into) points.push(...into);
  const metres = before + long(points) + beyond;
  return pointless(metres, before + beyond, distance(me, goal)) ? undefined : { points, metres, beyond };
}

const long = (points: readonly Spot[]) => points.reduce((sum, p, i) => (i ? sum + distance(points[i - 1]!, p) : 0), 0);

/** What is left of a known way, or undefined when you have left it or no longer need it. Saves searching, and keeps the line from jumping between two equal ways. */
export function follow({ points, beyond }: Route, me: Spot & { z?: number }, goal: Spot): Route | undefined {
  let best: { i: number; spot: High; off: number; at: number; score: number } | undefined;
  for (let i = 1, gone = 0; i < points.length && gone < AHEAD; i++) {
    if (best && best.off <= ON && gone > best.at + NEXT) break;
    const [a, b] = [points[i - 1]!, points[i]!];
    const { off, along } = nearest(me, a, b);
    const metres = distance(a, b);
    const score = off + LATER * (gone + along * metres);
    if (off <= BESIDE && (!best || score < best.score)) best = { i, off, spot: between(a, b, along), at: gone, score };
    gone += metres;
  }
  if (!best || (me.z !== undefined && Math.abs(me.z - best.spot.z) > LEVEL)) return undefined;
  const rest = [best.spot, ...points.slice(best.i)];
  const metres = best.off + long(rest) + beyond;
  return pointless(metres, best.off + beyond, distance(me, goal)) ? undefined : { points: rest, metres, beyond };
}

/** What to draw: the way itself from you on, and the bits off the road at its ends, where nobody says how to go. `at` is where you are drawn, which can lag behind. */
export function drawn(me: Spot, way: readonly Spot[], goal: Spot, at = me): { road: Spot[]; off: [Spot, Spot][] } {
  const [first, last] = [way[0]!, way.at(-1)!];
  const beside = distance(me, first) <= BESIDE;
  const off: [Spot, Spot][] = beside ? [] : [[at, first]];
  if (distance(last, goal) > BESIDE) off.push([last, goal]);
  return { road: beside ? [at, ...way] : [...way], off };
}

/** A binary heap: the lowest rank first. Two lists of numbers, so that a long search makes no garbage. */
class Heap {
  private items: number[] = [];
  private ranks: number[] = [];
  push(i: number, rank: number) {
    const { items, ranks } = this;
    let at = ranks.length;
    for (let up = (at - 1) >> 1; at > 0 && ranks[up]! > rank; at = up, up = (at - 1) >> 1) ((items[at] = items[up]!), (ranks[at] = ranks[up]!));
    ((items[at] = i), (ranks[at] = rank));
  }
  pop(): { i: number; rank: number } | undefined {
    const { items, ranks } = this;
    if (!ranks.length) return undefined;
    const top = { i: items[0]!, rank: ranks[0]! };
    const i = items.pop()!;
    const rank = ranks.pop()!;
    const n = ranks.length;
    if (!n) return top;
    let at = 0;
    for (;;) {
      let low = 2 * at + 1;
      if (low + 1 < n && ranks[low + 1]! < ranks[low]!) low++;
      if (low >= n || ranks[low]! >= rank) break;
      ((items[at] = items[low]!), (ranks[at] = ranks[low]!));
      at = low;
    }
    ((items[at] = i), (ranks[at] = rank));
    return top;
  }
}
