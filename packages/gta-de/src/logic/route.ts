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
  steps: Step[][];
}
type High = Spot & { z: number };
export interface Route {
  /** From the road beside you to the road beside the goal. */
  points: High[];
  /** All of it, with the bits off the road at both ends. */
  metres: number;
  /** The bit from the last point to the goal. */
  beyond: number;
}

export function network({ places, ways: all }: Roads): Network {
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
  return { places, ways, steps };
}

/** The nearest point of a to b, and how far along it is, 0 to 1. */
function nearest(p: Spot, a: Spot, b: Spot): Spot & { along: number; off: number } {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const long = dx * dx + dy * dy;
  const along = long ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / long)) : 0;
  const spot = { x: a.x + dx * along, y: a.y + dy * along };
  return { ...spot, along, off: distance(p, spot) };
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
function feet({ places, ways }: Network, p: Pose & { z?: number }): Map<number, Foot> {
  const best = new Map<number, Foot>();
  for (const way of ways) {
    const [a, b] = [places[way.from]!, places[way.to]!];
    const known = best.get(way.part);
    const at = nearest(p, a, b);
    if (known && at.off >= known.score) continue;
    const { z } = between(a, b, at.along);
    let score = at.off;
    // of two roads one above the other, the one at your height
    if (p.z !== undefined) score += 3 * Math.max(0, Math.abs(p.z - z) - 4);
    // of the two sides of an avenue, the one that goes your way
    const face = facing(p, a, b);
    if ((face > 0.5 && way.there >= AGAINST) || (face < -0.5 && way.back >= AGAINST)) score += 20;
    if (!known || score < known.score) best.set(way.part, { ...at, z, way, score });
  }
  return best;
}

/** The way by road, or undefined when it makes no sense: in the air, at sea, or when the goal is as near as the road. */
export function findRoute(net: Network, me: Pose & { z?: number }, goal: Spot): Route | undefined {
  const [mine, theirs] = [feet(net, me), feet(net, { x: goal.x, y: goal.y })];
  let ends: [Foot, Foot] | undefined;
  for (const [part, a] of mine) {
    if (a.off > FAR) continue;
    const b = theirs.get(part)!;
    if (!ends || a.score + b.off < ends[0].score + ends[1].off) ends = [a, b];
  }
  if (!ends) return undefined;
  const [start, end] = ends;
  const { places, steps } = net;
  if ((me.z !== undefined && me.z - start.z > HIGH) || start.off + end.off >= distance(me, goal)) return undefined;

  const face = facing(me, places[start.way.from]!, places[start.way.to]!);
  const turn = (against: boolean) => (against ? TURN : 0);
  const [onward, backward] = [turn(face < -0.3), turn(face > 0.3)];
  const s = start.way;
  const e = end.way;
  const cost = places.map(() => Infinity);
  const before = places.map(() => -1);
  const heap = new Heap();
  const reach = (i: number, c: number, from: number) => {
    if (c >= cost[i]!) return;
    ((cost[i] = c), (before[i] = from));
    heap.push(i, c + distance(places[i]!, end));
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
    if (at.rank > cost[i]! + distance(places[i]!, end) + 1e-6) continue; // reached cheaper since
    const rest = i === e.from ? end.along * e.metres * e.there : i === e.to ? (1 - end.along) * e.metres * e.back : Infinity;
    if (cost[i]! + rest < total) ((total = cost[i]! + rest), (last = i));
    for (const { to, cost: c } of steps[i]!) reach(to, cost[i]! + c, i);
  }
  if (total === Infinity) return undefined;
  const points: High[] = [{ x: end.x, y: end.y, z: end.z }];
  for (let i = last; i >= 0; i = before[i]!) points.push({ x: places[i]!.x, y: places[i]!.y, z: places[i]!.z });
  points.push({ x: start.x, y: start.y, z: start.z });
  points.reverse();
  const metres = start.off + long(points) + end.off;
  return pointless(metres, start.off + end.off, distance(me, goal)) ? undefined : { points, metres, beyond: end.off };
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

/** A binary heap: the lowest rank first. */
class Heap {
  private list: { i: number; rank: number }[] = [];
  push(i: number, rank: number) {
    const l = this.list;
    let at = l.push({ i, rank }) - 1;
    for (let up = (at - 1) >> 1; at > 0 && l[up]!.rank > l[at]!.rank; at = up, up = (at - 1) >> 1) [l[up], l[at]] = [l[at]!, l[up]!];
  }
  pop() {
    const l = this.list;
    const top = l[0];
    const end = l.pop();
    if (!top || !end || !l.length) return top;
    l[0] = end;
    for (let at = 0; ;) {
      let low = 2 * at + 1;
      if (low + 1 < l.length && l[low + 1]!.rank < l[low]!.rank) low++;
      if (low >= l.length || l[low]!.rank >= l[at]!.rank) return top;
      [l[low], l[at]] = [l[at]!, l[low]!];
      at = low;
    }
  }
}
