import type { Log, Sky } from "../protocol.ts";
import type { Point, Size } from "./map.ts";

/** Just outside the outermost planet, game metres. */
const EDGE = 22000;
/** A thing this close to a planet is drawn beside it: at true scale it would be on top. */
const NEAR_PLANET = 1600;
export const PLANET = 23;
export const MOON = 11;
export const SUN = 38;

export interface Orbit {
  id: string;
  rx: number;
  ry: number;
}
export interface Globe extends Point {
  id: string;
  r: number;
}
export interface Scene {
  sun: Point;
  orbits: Orbit[];
  globes: Globe[];
  me?: Point;
  ship?: Point;
  /** The player is at the ship: one mark for both. */
  together: boolean;
}

/** Only planets this log names: right after another profile was opened the positions can still be the last one's. */
export const named = (sky: Sky, log: Pick<Log, "bodies">): Sky => {
  const ids = new Set(log.bodies.map((b) => b.id));
  const bodies = sky.bodies.filter((b) => ids.has(b.id));
  return bodies.length === sky.bodies.length ? sky : { ...sky, bodies };
};

/** Distance from the sun on the panel, 0 to 1. The inner planets would be a clump at true scale. */
const reach = (metres: number) => Math.min(1.04, 0.26 + 0.74 * Math.sqrt(Math.max(0, metres) / EDGE));

/**
 * The solar system from above and a little from the side, so that wide orbits fit a wide panel.
 * `moved` holds planets whose distance to the sun changes: no circle for those.
 */
export function layout(sky: Sky, size: Size, moved: ReadonlySet<string> = new Set()): Scene {
  const sun = { x: size.w / 2, y: size.h / 2 };
  const most = { x: size.w / 2 - PLANET - 14, y: size.h / 2 - PLANET - 4 };
  const place = (p: Point): Point => {
    const metres = Math.hypot(p.x, p.y);
    if (metres < 1) return sun;
    const k = reach(metres) / metres;
    return { x: sun.x + p.x * k * most.x, y: sun.y - p.y * k * most.y };
  };
  const beside = (p: Point, planet: Point & { at: Point }, away: number): Point => {
    const [dx, dy] = [p.x - planet.x, p.y - planet.y];
    const far = Math.hypot(dx, dy) || 1;
    return { x: planet.at.x + (dx / far) * away, y: planet.at.y - (dy / far) * away };
  };

  const main = sky.bodies.filter((b) => !b.of || !sky.bodies.some((o) => o.id === b.of && !o.of)).map((b) => ({ ...b, at: place(b), r: PLANET }));
  // Two planets that circle each other would lie on top of each other.
  for (const a of main)
    for (const b of main) {
      const gap = PLANET * 2 + 2;
      const apart = Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y);
      if (a === b || apart >= gap || Math.hypot(a.x - b.x, a.y - b.y) > 2500) continue;
      const push = (gap - apart) / 2;
      const angle = Math.atan2(-(b.y - a.y), b.x - a.x);
      a.at = { x: a.at.x - Math.cos(angle) * push, y: a.at.y - Math.sin(angle) * push };
      b.at = { x: b.at.x + Math.cos(angle) * push, y: b.at.y + Math.sin(angle) * push };
    }
  const globes: Globe[] = main.map((b) => ({ id: b.id, ...b.at, r: b.r }));
  for (const b of sky.bodies) {
    const planet = main.find((m) => m.id === b.of);
    if (planet && !main.some((m) => m.id === b.id)) globes.push({ id: b.id, ...beside(b, planet, PLANET + MOON + 5), r: MOON });
  }
  const mark = (p: Point | undefined, away: number): Point | undefined => {
    if (!p) return undefined;
    const planet = main.find((m) => Math.hypot(m.x - p.x, m.y - p.y) < NEAR_PLANET);
    return planet ? beside(p, planet, away) : place(p);
  };
  const together = !!sky.me && !!sky.ship && Math.hypot(sky.me.x - sky.ship.x, sky.me.y - sky.ship.y) < 120;
  let ship = mark(sky.ship, PLANET + 9);
  const me = mark(sky.me, PLANET + 9);
  if (me && ship && !together && Math.hypot(me.x - ship.x, me.y - ship.y) < 22) {
    // Both beside one planet: keep the marks apart.
    const angle = Math.atan2(ship.y - me.y, ship.x - me.x || 1);
    ship = { x: me.x + Math.cos(angle) * 22, y: me.y + Math.sin(angle) * 22 };
  }
  return {
    sun,
    orbits: main.filter((b) => !moved.has(b.id)).map((b) => ({ id: b.id, rx: reach(Math.hypot(b.x, b.y)) * most.x, ry: reach(Math.hypot(b.x, b.y)) * most.y })),
    globes,
    ...(me && { me }),
    ...(ship && !together && { ship }),
    together,
  };
}

/** Remembers how far from the sun each planet was, and names those that do not keep their distance. */
export function wanderers(seen: Map<string, [number, number]>, sky: Sky): Set<string> {
  for (const b of sky.bodies) {
    const metres = Math.hypot(b.x, b.y);
    const [low, high] = seen.get(b.id) ?? [metres, metres];
    seen.set(b.id, [Math.min(low, metres), Math.max(high, metres)]);
  }
  return new Set([...seen].filter(([, [low, high]]) => high - low > 0.04 * high + 300).map(([id]) => id));
}

/** x: where the name starts; y: its middle. */
export interface Label extends Point {
  id: string;
}

const HIGH = 18;
/** Where a name can go, best first: below, beside, above, then the corners. In half widths and heights away from the planet. */
const SPOTS = [
  [0, 1],
  [1, 0],
  [-1, 0],
  [0, -1],
  [0.6, 1],
  [-0.6, 1],
  [0.6, -1],
  [-0.6, -1],
  [0, 1.9],
  [0, -1.9],
] as const;

interface Box extends Point {
  w: number;
  h: number;
}
const shared = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * A name beside each planet, clear of planets, marks and other names, and always inside the panel. When planets line up,
 * names placed early can stand in the way of later ones, so every name gets a few more turns to find a better place.
 */
export function labels(globes: readonly Globe[], widths: Record<string, number>, size: Size, avoid: readonly Point[] = []): Label[] {
  const things: Box[] = globes.map((g) => ({ x: g.x - g.r, y: g.y - g.r, w: g.r * 2, h: g.r * 2 }));
  things.push({ x: size.w / 2 - SUN, y: size.h / 2 - SUN, w: SUN * 2, h: SUN * 2 }, ...avoid.map((p) => ({ x: p.x - 10, y: p.y - 10, w: 20, h: 20 })));
  const boxes: (Box | undefined)[] = globes.map(() => undefined);
  const inside = (at: number, long: number, room: number) => Math.max(2, Math.min(at, room - long - 2));
  for (let turn = 0; turn < 4; turn++)
    globes.forEach((g, i) => {
      const w = widths[g.id] ?? 60;
      let least = Infinity;
      SPOTS.forEach(([dx, dy], n) => {
        const middle = { x: g.x + dx * (dy ? w / 2 : w / 2 + g.r + 5), y: g.y + dy * (g.r + HIGH / 2 + 3) };
        const box = { x: inside(middle.x - w / 2, w, size.w), y: inside(middle.y - HIGH / 2, HIGH, size.h), w, h: HIGH };
        const cost =
          things.reduce((sum, t) => sum + shared(box, t), 0) +
          // two names on each other are worse than a name on a planet
          boxes.reduce((sum, b, j) => sum + (b && j !== i ? shared(box, b) * 3 : 0), 0) +
          n * 4;
        if (cost < least) [least, boxes[i]] = [cost, box];
      });
    });
  return globes.map((g, i) => ({ id: g.id, x: boxes[i]!.x, y: boxes[i]!.y + HIGH / 2 }));
}
