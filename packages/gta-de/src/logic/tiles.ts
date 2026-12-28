import type { Spot } from "./geo.ts";

/** Device pixels on a side. */
export const TILE = 256;
/** Pixels to a metre of the coarsest tiles; each level doubles it. */
const COARSE = 0.25;
export const LEVELS = 4;

export interface View {
  /** World place in the middle of the picture. */
  at: Spot;
  /** Device pixels to a metre. */
  scale: number;
  width: number;
  height: number;
}
export interface Tile {
  level: number;
  i: number;
  j: number;
}

export const levelScale = (level: number) => COARSE * 2 ** level;
/** The level that is drawn nearest to its own size, never blown up more than half again. */
export const levelFor = (scale: number) => Math.max(0, Math.min(LEVELS - 1, Math.ceil(Math.log2(scale / COARSE) - 0.6)));
/** World metres a tile covers: west, south, east, north. j counts southwards. */
export function tileBox({ level, i, j }: Tile): [number, number, number, number] {
  const m = TILE / levelScale(level);
  return [i * m, -(j + 1) * m, (i + 1) * m, -j * m];
}
export const toScreen = (v: View, p: Spot): Spot => ({ x: v.width / 2 + (p.x - v.at.x) * v.scale, y: v.height / 2 - (p.y - v.at.y) * v.scale });
export const toWorld = (v: View, p: Spot): Spot => ({ x: v.at.x + (p.x - v.width / 2) / v.scale, y: v.at.y - (p.y - v.height / 2) / v.scale });

/** Tiles in view, the middle ones first, none outside a world of this half size. */
export function tilesIn(v: View, world: number, level = levelFor(v.scale)): Tile[] {
  const m = TILE / levelScale(level);
  const a = toWorld(v, { x: 0, y: 0 });
  const b = toWorld(v, { x: v.width, y: v.height });
  const edge = Math.ceil(world / m);
  const from = (n: number) => Math.max(-edge, Math.floor(n / m));
  const to = (n: number) => Math.min(edge - 1, Math.floor(n / m));
  const tiles: Tile[] = [];
  for (let j = from(-a.y); j <= to(-b.y); j++) for (let i = from(a.x); i <= to(b.x); i++) tiles.push({ level, i, j });
  const off = (t: Tile) => Math.hypot((t.i + 0.5) * m - v.at.x, -(t.j + 0.5) * m - v.at.y);
  return tiles.sort((p, q) => off(p) - off(q));
}

/** Where the line to something outside the picture meets its edge, and the way it points; undefined when it is inside. */
export function edgeOf(
  v: { width: number; height: number },
  p: Spot,
  inset: { top: number; right: number; bottom: number; left: number },
): { x: number; y: number; angle: number } | undefined {
  const [x0, y0, x1, y1] = [inset.left, inset.top, v.width - inset.right, v.height - inset.bottom];
  if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) return undefined;
  const c = { x: v.width / 2, y: v.height / 2 };
  const [dx, dy] = [p.x - c.x, p.y - c.y];
  const t = Math.min(dx ? ((dx > 0 ? x1 : x0) - c.x) / dx : Infinity, dy ? ((dy > 0 ? y1 : y0) - c.y) / dy : Infinity);
  return { x: c.x + dx * t, y: c.y + dy * t, angle: Math.atan2(dy, dx) };
}
