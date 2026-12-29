import { type Box, boxAround } from "./geometry.ts";

/** What the map shows: the middle in game units, and how many CSS pixels one unit takes. */
export interface Camera {
  x: number;
  y: number;
  scale: number;
}
export interface Size {
  width: number;
  height: number;
}

/** CSS pixels per game unit while following Ori: about as sharp as the painting. */
export const WALKING = 2.2;
/** The furthest the view moves away by itself: smaller rooms are lost behind the icons and Ori. */
const READABLE = 1.1;
const FAR = 0.25;
const NEAR = 5;

export const toScreen = (c: Camera, s: Size, x: number, y: number) => ({
  x: (x - c.x) * c.scale + s.width / 2,
  y: (c.y - y) * c.scale + s.height / 2,
});

type Edge = { top: number; right: number; bottom: number; left: number };

/** Shows the whole box, with room at the edges for what lies over the map; never closer than walking. */
export function fit(box: Box, s: Size, edge: Edge): Camera {
  const width = Math.max(1, s.width - edge.left - edge.right);
  const height = Math.max(1, s.height - edge.top - edge.bottom);
  const scale = clamp(Math.min(width / Math.max(1, box.right - box.left), height / Math.max(1, box.top - box.bottom)), FAR, WALKING);
  return {
    x: (box.left + box.right) / 2 + (edge.right - edge.left) / 2 / scale,
    y: (box.bottom + box.top) / 2 + (edge.top - edge.bottom) / 2 / scale,
    scale,
  };
}

/** Shows Ori and the nearest of these places, and as many more as fit while the rooms stay readable. */
export function fitNearest(places: number[][], ori: { x: number; y: number }, s: Size, edge: Edge): Camera {
  const away = ([x, y]: number[]) => Math.hypot(x! - ori.x, y! - ori.y);
  const view = (some: number[][]) => {
    const box = boxAround([...some, [ori.x, ori.y]])!;
    return fit({ left: box.left - 15, right: box.right + 15, bottom: box.bottom - 15, top: box.top + 15 }, s, edge);
  };
  const sorted = [...places].sort((a, b) => away(a) - away(b));
  let best = view(sorted.slice(0, 1));
  for (let count = 2; count <= sorted.length; count++) {
    const next = view(sorted.slice(0, count));
    if (next.scale < READABLE) break;
    best = next;
  }
  return best;
}

/** Dragging by some pixels. */
export const drag = (c: Camera, dx: number, dy: number): Camera => ({ ...c, x: c.x - dx / c.scale, y: c.y + dy / c.scale });

/** Zooming while the point under the fingers stays where it is. */
export function zoom(c: Camera, s: Size, factor: number, at: { x: number; y: number }): Camera {
  const scale = clamp(c.scale * factor, FAR, NEAR);
  const dx = at.x - s.width / 2;
  const dy = at.y - s.height / 2;
  return { x: c.x + dx / c.scale - dx / scale, y: c.y - dy / c.scale + dy / scale, scale };
}

/** Keeps some of the box in view. */
export const hold = (c: Camera, box: Box): Camera => ({ ...c, x: clamp(c.x, box.left, box.right), y: clamp(c.y, box.bottom, box.top) });

/** One step of the way from one view to another; arrives when close enough. */
export function glide(from: Camera, to: Camera, ms: number): Camera {
  const k = 1 - Math.exp(-ms / 160);
  const near = Math.abs(from.x - to.x) * to.scale < 0.4 && Math.abs(from.y - to.y) * to.scale < 0.4 && Math.abs(from.scale / to.scale - 1) < 0.002;
  if (near) return to;
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, scale: from.scale * (to.scale / from.scale) ** k };
}

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
