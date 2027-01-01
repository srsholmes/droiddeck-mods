import { PX, TILE, type Layout, type Mark, type RegionFile, type Sheet } from "../art/region.ts";
import type { Gates } from "../art/story.ts";
import { bit, bytes } from "./bits.ts";
import { ALWAYS, isOpen, type Story } from "./gates.ts";

/**
 * Which ground of a region is drawn, and what stands on it: the game's own rules, after Cybranfox's Reveal.java,
 * Regions.java and Position.java (MIT). Nothing that is not proven explored is shown as explored.
 */

export type Grid = boolean[][];
/** Units a tile. */
const T = TILE / PX;

export interface Part {
  /** Its place in the region's file. */
  sheet: number;
  map: number;
  /** Units from the region's corner. */
  x: number;
  y: number;
  /** Explored tiles, rows of columns. */
  explored: Grid;
  /** The area you are in. */
  here: boolean;
}
export interface Exit {
  x: number;
  y: number;
  lx: number;
  ly: number;
  name: string;
  /** Not open yet. */
  shut: boolean;
  /** The ground before it is explored. Until then its name is a hint. */
  reached: boolean;
  /** Leads out of the area you are in. */
  here: boolean;
  /** From the area to the exit. */
  way: Way | undefined;
}
export interface Symbol {
  type: number;
  x: number;
  y: number;
  /** From the symbol to its spot, when it is drawn beside it. */
  way: Way | undefined;
}
/** A line on the map. */
export interface Way {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}
export interface View {
  /** The area you are in first. */
  parts: Part[];
  /** Between two areas that are both shown. */
  ways: Way[];
  exits: Exit[];
  symbols: Symbol[];
}
/** Why there is no map. */
export type NoMap = "floors" | "size" | "none";

export interface Seen {
  areas: readonly (readonly [number, string])[];
}
export interface Fresh {
  map: number;
  width: number;
  height: number;
  tiles: string;
}

/** Only these widths were compared with the game's own screen; the record is laid out by width. */
const WIDTHS = [512, 1024];
const stride = (width: number) => (width / TILE) >> 3;

export function grid(width: number, height: number, tiles: (x: number, y: number) => boolean): Grid {
  return Array.from({ length: height / TILE }, (_, y) => Array.from({ length: width / TILE }, (_, x) => tiles(x, y)));
}
function explored({ width, height }: Sheet, records: readonly Uint8Array[]): Grid {
  const row = stride(width);
  return grid(width, height, (x, y) => records.some((r) => bit(r, 8 * y * row + x)));
}
const some = (g: Grid) => g.some((row) => row.includes(true));

/** The tiles of a sheet that have ink at all. */
export function inked({ width, height, ink }: Sheet): Grid {
  return grid(width, height, (tx, ty) => {
    for (let y = ty * TILE; y < (ty + 1) * TILE; y++) {
      const from = y * width + tx * TILE;
      for (let i = from; i < from + TILE; i++) if (ink[i]) return true;
    }
    return false;
  });
}

const drawable = (s: Sheet, all: readonly Sheet[]): NoMap | undefined =>
  all.filter((o) => o.map === s.map).length > 1
    ? "floors"
    : !WIDTHS.includes(s.width) || (s.height / TILE) * stride(s.width) > 32 || s.height % TILE
      ? "size"
      : undefined;

/** Where the sheets of a file lie: the layout and the file name the same areas, or the layout is not used. */
export function places(file: RegionFile, layout: Layout | undefined): ({ x: number; y: number } | undefined)[] {
  const same = (a: number[], b: number[]) => a.length === b.length && a.sort((p, q) => p - q).every((v, i) => v === [...b].sort((p, q) => p - q)[i]);
  if (!layout || !same(layout.places.map((p) => p.map), file.sheets.map((s) => s.map))) return file.sheets.map(() => undefined); // prettier-ignore
  const left = [...layout.places];
  return file.sheets.map((s) => {
    const i = left.findIndex((p) => p.map === s.map);
    const [p] = left.splice(i, 1);
    return { x: p!.x, y: p!.y };
  });
}

interface Ground {
  file: RegionFile & { inked?: readonly Grid[] };
  layout: Layout | undefined;
  /** The slot each area has in the player's own files. */
  slots: readonly (number | undefined)[];
  exitNames: ReadonlyMap<number, string>;
  gates: Gates;
}
interface Now {
  map: number;
  /** The slot the game itself uses for this area. */
  slot: number | undefined;
  seen: Seen | undefined;
  fresh: Fresh | undefined;
  story: Story | undefined;
}

export function view({ file, layout, slots, exitNames, gates }: Ground, now: Now): View | NoMap {
  const mine = file.sheets.findIndex((s) => s.map === now.map);
  const sheet = file.sheets[mine];
  if (!sheet) return "none";
  const why = drawable(sheet, file.sheets);
  if (why) return why;
  const at = places(file, layout);
  const saved = new Map(now.seen?.areas);
  const record = (map: number) => {
    const slot = slots[map];
    const hex = slot === undefined ? undefined : saved.get(slot);
    return hex === undefined ? undefined : bytes(hex);
  };
  // files and game must mean the same slot, or the record belongs to another area
  const trusted = now.slot !== undefined && slots[now.map] === now.slot;
  const records: Uint8Array[] = [];
  const own = trusted ? record(now.map) : undefined;
  if (own) records.push(own);
  if (now.fresh && now.fresh.map === now.map && now.fresh.width === sheet.width && now.fresh.height === sheet.height) records.push(bytes(now.fresh.tiles));

  const parts: Part[] = [
    {
      sheet: mine,
      map: sheet.map,
      ...(at[mine] ?? { x: 0, y: 0 }),
      explored: explored(sheet, records),
      here: true,
    },
  ];
  if (trusted)
    file.sheets.forEach((s, i) => {
      const [place, r] = [at[i], record(s.map)];
      if (i === mine || !place || !r || drawable(s, file.sheets)) return;
      const g = explored(s, [r]);
      const ink = file.inked?.[i];
      if (some(ink ? g.map((row, y) => row.map((on, x) => on && !!ink[y]?.[x])) : g))
        parts.push({
          sheet: i,
          map: s.map,
          ...place,
          explored: g,
          here: false,
        });
    });

  const shown = new Set(parts.map((p) => p.map));
  const ways = at[mine] && layout ? layout.links.filter((l) => l.a !== l.b && shown.has(l.a) && shown.has(l.b)) : [];
  const exits = at[mine] && layout ? layout.exits.flatMap((e): Exit[] => {
    const name = exitNames.get(e.text);
    const owner = exitOwner(layout, file, at, e.x, e.y);
    if (!name || owner === undefined || !shown.has(owner)) return [];
    const way = wayOut(layout, owner, e.x, e.y);
    const reached = parts.some((p) => p.map === owner && (way ? near(p.explored, way.ax - p.x, way.ay - p.y) : near(p.explored, e.x - p.x, e.y - p.y, 2)));
    return [{ x: e.x, y: e.y, lx: e.lx, ly: e.ly, name, shut: now.story !== undefined && !isOpen(e.gate, now.story, gates), reached, here: owner === now.map, way }];
  }) : []; // prettier-ignore
  const symbols = parts.flatMap((p) =>
    file.marks
      .filter((m) => m.map === p.map && isMarked(m, now.story, gates, p.explored))
      .map((m) => ({ type: m.type, x: p.x + m.dx, y: p.y + m.dy, way: p.explored[Math.trunc(m.sy / T)]?.[Math.trunc(m.sx / T)] ? spot(m, p) : undefined })),
  );
  return { parts, ways, exits, symbols };
}

const BESIDE = 7;
/** The line from a symbol to the spot it stands for, which has to be explored; none when it lies on it, or has no spot. */
function spot({ sx, sy, dx, dy }: Mark, { x, y }: Part): Way | undefined {
  if (!sx || !sy || Math.hypot(sx - dx, sy - dy) < BESIDE) return undefined;
  return { ax: x + dx, ay: y + dy, bx: x + sx, by: y + sy };
}

const ALWAYS_DRAWN = [14, 20, 23, 24];
const STORY_EXIT = 14;
/** Marks of a hunt. The game draws them only on that hunt's own map, not on this one. */
const HUNT = 9;
/** Whether the game draws a symbol now: its gate, the ground it stands for, and for the story's exit whether it is the one. */
export function isMarked(m: Mark, story: Story | undefined, gates: Gates, explored: Grid): boolean {
  if (m.gate === 1 || m.gate === ALWAYS || !isOpen(m.gate, story, gates)) return false;
  if (m.group === HUNT) return false;
  if (m.group !== 6 && (m.sx === 0 || m.sy === 0)) return false;
  if (!ALWAYS_DRAWN.includes(m.type) && !explored[Math.trunc(m.sy / T)]?.[Math.trunc(m.sx / T)]) return false;
  return m.type !== STORY_EXIT || (story !== undefined && m.index === story.exit);
}
/** On explored ground or at most so many tiles away. */
function near(g: Grid, x: number, y: number, tiles = 1): boolean {
  const [cx, cy] = [Math.floor(x / T), Math.floor(y / T)];
  return g.some((row, ty) => Math.abs(ty - cy) <= tiles && row.some((on, tx) => on && Math.abs(tx - cx) <= tiles));
}

/** The line that ends at an exit, from the area's side; undefined when none does. */
function wayOut(layout: Layout, map: number, x: number, y: number): Way | undefined {
  const lines = layout.links
    .filter((l) => l.a === map && l.b === map)
    .map((l) =>
      Math.hypot(l.ax - x, l.ay - y) < Math.hypot(l.bx - x, l.by - y) ? { ax: l.bx, ay: l.by, bx: l.ax, by: l.ay } : { ax: l.ax, ay: l.ay, bx: l.bx, by: l.by },
    )
    .map((way) => ({ way, d: Math.hypot(way.bx - x, way.by - y) }))
    .sort((a, b) => a.d - b.d);
  return lines[0] && lines[0].d <= 30 ? lines[0].way : undefined;
}

/** The area an exit belongs to: the one whose way out ends there, or else the nearest. */
function exitOwner(layout: Layout, file: RegionFile, at: ({ x: number; y: number } | undefined)[], x: number, y: number): number | undefined {
  const ways = layout.links
    .filter((l) => l.a === l.b)
    .map((l) => ({
      map: l.a,
      d: Math.min(Math.hypot(l.ax - x, l.ay - y), Math.hypot(l.bx - x, l.by - y)),
    }))
    .sort((a, b) => a.d - b.d);
  if (ways[0] && ways[0].d <= 30 && (!ways[1] || ways[1].d > 2 * ways[0].d)) return ways[0].map;
  const areas = file.sheets.flatMap((s, i) => {
    const p = at[i];
    if (!p) return [];
    const [w, h] = [s.width / PX, s.height / PX];
    return [
      {
        map: s.map,
        d: Math.hypot(Math.max(0, p.x - x, x - p.x - w), Math.max(0, p.y - y, y - p.y - h)),
      },
    ];
  });
  return areas.sort((a, b) => a.d - b.d)[0]?.map;
}

export interface Here {
  x?: number | undefined;
  z?: number | undefined;
  ox?: number | undefined;
  oz?: number | undefined;
}
/** The file's corner and the game's are 2 units apart in the East Spur Stairs. Walls on both sides show the game's is right. A tile is 16. */
const ASTRAY = 4;
/** Where you are, in units from the corner of your area's sheet; undefined when the game's own map means another sheet. */
export function standing({ x, z, ox, oz }: Here, sheet: Sheet): { x: number; y: number } | undefined {
  if (x === undefined || z === undefined || ox === undefined || oz === undefined) return undefined;
  if (Math.abs(ox - sheet.x0) > ASTRAY || Math.abs(oz - sheet.z0) > ASTRAY) return undefined;
  const at = { x: x - ox, y: z - oz };
  return at.x < 0 || at.y < 0 || at.x >= sheet.width / PX || at.y >= sheet.height / PX ? undefined : at;
}

/** What has to be in the picture: explored tiles with ink of the area you are in, and the names of its exits. All of its sheet when there is nothing yet. */
export function frame(
  part: Part,
  sheet: Sheet,
  ink: Grid,
  names: readonly { lx: number; ly: number }[] = [],
): { x: number; y: number; width: number; height: number } {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const add = (x: number, y: number, size: number) => {
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + size), Math.max(y1, y + size)];
  };
  part.explored.forEach((row, y) => row.forEach((on, x) => on && ink[y]?.[x] && add(x * T, y * T, T)));
  if (x1 < x0) [x0, y0, x1, y1] = [0, 0, sheet.width / PX, sheet.height / PX];
  for (const { lx, ly } of names) add(lx - part.x - T / 4, ly - part.y - T / 4, T / 2);
  return { x: part.x + x0, y: part.y + y0, width: x1 - x0, height: y1 - y0 };
}
