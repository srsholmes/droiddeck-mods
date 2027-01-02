import type { Box, Spot3 } from "./place.ts";

/** What is in the middle of the map, in metres, and how many px a metre has. */
export interface View {
  x: number;
  y: number;
  scale: number;
}
export interface Size {
  width: number;
  height: number;
}
/** With the skater in the middle, and close to one spot. */
export const START = 7;
export const CLOSE = 32;
const FAR = 2;
const clamp = (n: number, from: number, to: number) => Math.max(from, Math.min(to, n));

/** So far out that all of it fits. */
export const farthest = (box: Box | undefined, size: Size): number =>
  box ? clamp(0.96 * Math.min(size.width / (box.right - box.left), size.height / (box.bottom - box.top)), 0.15, FAR) : FAR;
/** Larger or smaller, with what is at (x, y) of the screen staying where it is. */
export function zoom(view: View, factor: number, size: Size, least: number, at = { x: size.width / 2, y: size.height / 2 }): View {
  const scale = clamp(view.scale * factor, least, CLOSE);
  const [dx, dy] = [at.x - size.width / 2, at.y - size.height / 2];
  return { x: view.x + dx / view.scale - dx / scale, y: view.y + dy / view.scale - dy / scale, scale };
}
export const pan = (view: View, dx: number, dy: number): View => ({ ...view, x: view.x - dx / view.scale, y: view.y - dy / view.scale });

/** Not farther than the edge of the level. The skater may be outside of it. */
export function within(view: View, box: Box | undefined, you: readonly number[] | undefined): View {
  const xs = [...(box ? [box.left, box.right] : []), ...(you ? [you[0]!] : [])];
  const ys = [...(box ? [box.top, box.bottom] : []), ...(you ? [you[1]!] : [])];
  return xs.length ? { ...view, x: clamp(view.x, Math.min(...xs), Math.max(...xs)), y: clamp(view.y, Math.min(...ys), Math.max(...ys)) } : view;
}
/** Where a map opens without a skater: all of it. */
export const overview = (box: Box | undefined, size: Size): View =>
  box ? { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2, scale: farthest(box, size) } : { x: 0, y: 0, scale: START };

/** How much houses and trees hide: from far away all of it, close up one sees through them. */
export const coverAt = (scale: number): number => clamp(1 - (scale - 5) / 9, 0.24, 1);

/* ---- the picture of the level, in tiles */
/** Real pixels along the side of a tile. */
export const TILE = 512;
/** The level is painted at these sizes only, each half as large again; between them a tile is drawn a little larger or smaller. */
const STEP = 1.5;
/** px a metre of the next size that is no smaller than what is shown. */
export const paintedAt = (scale: number): number => STEP ** Math.ceil(Math.log(scale) / Math.log(STEP) - 0.2);
export interface Tile {
  key: string;
  column: number;
  row: number;
}
/** The tiles that cover the screen, those nearest to its middle first. `dense`: real pixels in a CSS px. */
export function tilesOf(view: View, size: Size, dense: number): { metres: number; scale: number; tiles: Tile[] } {
  const scale = paintedAt(view.scale);
  const metres = TILE / dense / scale;
  const [w, h] = [size.width / 2 / view.scale, size.height / 2 / view.scale];
  const tiles: (Tile & { far: number })[] = [];
  for (let row = Math.floor((view.y - h) / metres); row * metres < view.y + h; row++)
    for (let column = Math.floor((view.x - w) / metres); column * metres < view.x + w; column++)
      tiles.push({
        key: `${scale.toFixed(3)}/${column}/${row}`,
        column,
        row,
        far: Math.hypot((column + 0.5) * metres - view.x, (row + 0.5) * metres - view.y),
      });
  return { metres, scale, tiles: tiles.sort((a, b) => a.far - b.far).map(({ key, column, row }) => ({ key, column, row })) };
}

/** Things that would lie over each other on the screen become one, in the place of the first. `wide` and `high`: of one of them, px. */
export function together<T extends { at: Spot3 }>(list: readonly T[], scale: number, wide = 48, high = wide): { at: Spot3; of: T[] }[] {
  const shown: { at: Spot3; of: T[] }[] = [];
  for (const t of list) {
    const over = shown.find((s) => Math.abs(s.at[0] - t.at[0]) * scale < wide && Math.abs(s.at[1] - t.at[1]) * scale < high);
    if (over) over.of.push(t);
    else shown.push({ at: t.at, of: [t] });
  }
  return shown;
}

/** Room that is kept free along the edges of the map, px: for the name of the place above and the buttons on the right. */
const EDGE = { left: 34, top: 64, right: 104, bottom: 34 };
/** Where a place that is not on the screen is pointed at: on its edge, in px from the middle, and which way in degrees from up. Nothing when it can be seen. */
export function edgeOf(at: Spot3, view: View, size: Size): { x: number; y: number; turn: number } | undefined {
  const [dx, dy] = [(at[0] - view.x) * view.scale, (at[1] - view.y) * view.scale];
  const [w, h] = [size.width / 2, size.height / 2];
  if (Math.abs(dx) < w - 8 && Math.abs(dy) < h - 8) return undefined;
  const room = [dx < 0 ? w - EDGE.left : w - EDGE.right, dy < 0 ? h - EDGE.top : h - EDGE.bottom] as const;
  const k = Math.min(room[0] / Math.max(1, Math.abs(dx)), room[1] / Math.max(1, Math.abs(dy)));
  return { x: dx * k, y: dy * k, turn: (Math.atan2(dx, -dy) * 180) / Math.PI };
}
