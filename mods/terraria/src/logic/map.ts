import type { MapState } from "../protocol.ts";

export interface Point {
  x: number;
  y: number;
}
/** CSS px per tile. All of them are whole pixels on a screen with 2 px per CSS px, so the map stays crisp. */
export const ZOOMS = [0.5, 1, 1.5, 2, 3, 4] as const;
export const USUAL_ZOOM = 2; // index in ZOOMS

export interface Piece {
  /** File name in the map folder, with its version. */
  file: string;
  key: string;
  x: number;
  y: number;
}

/** The written pieces that touch a view of w by h CSS px around `center` (tiles). */
export function piecesInView(map: MapState, center: Point, zoom: number, w: number, h: number): Piece[] {
  const reach = { x: w / 2 / zoom, y: h / 2 / zoom };
  const found: Piece[] = [];
  for (const [key, version] of Object.entries(map.pieces)) {
    const n = Number(key);
    const x = (n % map.columns) * map.size;
    const y = Math.floor(n / map.columns) * map.size;
    if (x > center.x + reach.x || x + map.size < center.x - reach.x || y > center.y + reach.y || y + map.size < center.y - reach.y) continue;
    found.push({ key, x, y, file: `${String(n).padStart(2, "0")}.png?v=${version}` });
  }
  return found;
}

/** Keeps the middle of the view inside the world, and on whole tiles so pixels stay sharp. */
export function clampCenter(p: Point, world: { w: number; h: number } | undefined): Point {
  const { x, y } = within(p, world);
  return { x: Math.round(x), y: Math.round(y) };
}

/** The same without rounding, for a finger: a slow drag comes in steps of less than a tile, which rounding would swallow. */
export function within(p: Point, world: { w: number; h: number } | undefined): Point {
  const keep = (value: number, most: number) => Math.min(most, Math.max(0, value));
  return { x: keep(p.x, world?.w ?? Infinity), y: keep(p.y, world?.h ?? Infinity) };
}

/** Where a place is from here, in words: "214 tiles west, 80 down". */
export function wayTo(from: Point, to: Point): string {
  const dx = Math.round(to.x - from.x);
  const dy = Math.round(to.y - from.y);
  const parts: string[] = [];
  if (Math.abs(dx) >= 5) parts.push(`${Math.abs(dx)} tiles ${dx > 0 ? "right" : "left"}`);
  if (Math.abs(dy) >= 5) parts.push(`${Math.abs(dy)}${parts.length ? "" : " tiles"} ${dy > 0 ? "down" : "up"}`);
  return parts.join(", ") || "right here";
}

/** Share of the world that has a map piece at all: a new world has hardly any. */
export const isNewMap = (map: MapState): boolean => Object.keys(map.pieces).length <= 1;
