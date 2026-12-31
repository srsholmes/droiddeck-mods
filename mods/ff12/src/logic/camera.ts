/** How the map lies in its window. All in CSS px; the map itself is in units. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Camera {
  /** Px a unit. */
  scale: number;
  /** Where the corner of the region is in the window. */
  x: number;
  y: number;
}
export const NEAREST = 5;
const FARTHEST = 1.2;
const COMFORT = 1.95;
export const ZOOMS = [0.65, 1, 1.5, 2.1] as const;

/**
 * Shows all of `frame` in the free part of the window when it fits at a scale the eye can follow, or else what lies
 * around `you`, without leaving the frame. `zoom` is the player's own factor, `pan` how far the finger moved the map.
 */
export function camera(frame: Rect, free: Rect, you: { x: number; y: number } | undefined, zoom = 1, pan = { x: 0, y: 0 }): Camera {
  const fit = Math.min(free.width / frame.width, free.height / frame.height);
  const base = Math.min(3.6, you ? Math.max(COMFORT, fit) : fit);
  const scale = Math.min(NEAREST, Math.max(FARTHEST * Math.min(1, zoom), base * zoom));
  const along = (from: number, size: number, start: number, room: number, at: number | undefined) => {
    const middle = start + room / 2;
    if (size * scale <= room || at === undefined) return middle - (from + size / 2) * scale;
    const [least, most] = [start + room - (from + size) * scale, start - from * scale];
    return Math.min(most, Math.max(least, middle - at * scale));
  };
  return {
    scale,
    x: along(frame.x, frame.width, free.x, free.width, you?.x) + pan.x,
    y: along(frame.y, frame.height, free.y, free.height, you?.y) + pan.y,
  };
}

/** Which way you are going, in degrees from north, once you have moved enough to tell. */
export function heading(was: { x: number; y: number } | undefined, now: { x: number; y: number }): number | undefined {
  if (!was) return undefined;
  const [dx, dy] = [now.x - was.x, now.y - was.y];
  return Math.hypot(dx, dy) < 0.15 ? undefined : (Math.atan2(dx, -dy) * 180) / Math.PI;
}

/** Where a name begins whose middle is `x`: one at the side moves in, past the `buttons` at the right, as long as its middle is in the window. */
export function beside(x: number, y: number, width: number, height: number, window: number, buttons: Rect): number {
  if (x < 0 || x > window) return x - width / 2;
  const free = y < buttons.y + buttons.height && y + height > buttons.y ? buttons.x : window;
  return Math.max(0, Math.min(x - width / 2, free - width));
}

/** The labels that can be read: each one that does not lie over an earlier one, and all of it in the window or none. */
export function readable<T extends Rect>(labels: readonly T[], window: Rect, taken: readonly Rect[] = []): T[] {
  const inside = (r: Rect) => r.x >= window.x && r.y >= window.y && r.x + r.width <= window.x + window.width && r.y + r.height <= window.y + window.height;
  const meet = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  const shown: T[] = [];
  for (const l of labels) if (inside(l) && ![...taken, ...shown].some((o) => meet(l, o))) shown.push(l);
  return shown;
}
