import type { Point } from "./follow.ts";
import { SCREEN } from "./seen.ts";

export interface Ring extends Point {
  id: number;
}
/** What is known of the rings once a second. */
export interface Marks {
  used?: number[] | undefined;
  closed?: true | undefined;
}

/** Rings from left to right, as they come in the act, with those that are used up. */
export const ringList = (rings: readonly Ring[], marks: Marks | undefined): (Ring & { used: boolean })[] =>
  [...rings].sort((a, b) => a.x - b.x || a.y - b.y).map((r) => ({ ...r, used: marks?.used?.includes(r.id) ?? false }));

/** How far, in screens of the game: pixels say nothing to a player. */
const screens = (a: Point, b: Point) => Math.hypot((a.x - b.x) / SCREEN.width, (a.y - b.y) / SCREEN.height);

/** The nearest ring that can still be entered. None when all are closed. */
export function nearest(rings: readonly Ring[], marks: Marks | undefined, from: Point): { ring: Ring; far: string } | undefined {
  if (marks?.closed) return undefined;
  const [ring] = ringList(rings, marks)
    .filter((r) => !r.used)
    .sort((a, b) => screens(a, from) - screens(b, from));
  if (!ring) return undefined;
  const n = Math.round(screens(ring, from));
  return { ring, far: n < 1 ? "Close" : n === 1 ? "1 screen" : `${n} screens` };
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
/**
 * Where an arrow to something outside the view stands: on the line from the player to it, at the border of `box`. `angle` in
 * degrees, 0 to the right. `corner`: a place in the lower right that is taken; the arrow goes above it.
 */
export function arrowTo(from: Point, to: Point, box: Box, corner: { left: number; top: number }): Point & { angle: number } {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const reach = (d: number, low: number, high: number, at: number) => (d > 0 ? (high - at) / d : d < 0 ? (low - at) / d : Infinity);
  const t = Math.max(0, Math.min(reach(dx, box.left, box.right, from.x), reach(dy, box.top, box.bottom, from.y)));
  const x = Math.min(box.right, Math.max(box.left, from.x + dx * (Number.isFinite(t) ? t : 0)));
  const y = Math.min(box.bottom, Math.max(box.top, from.y + dy * (Number.isFinite(t) ? t : 0)));
  return { x, y: x > corner.left && y > corner.top ? corner.top : y, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}
