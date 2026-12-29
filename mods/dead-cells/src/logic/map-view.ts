export interface Room {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface View {
  /** Pixels per game tile. */
  scale: number;
  /** Pixel position of tile 0,0. */
  left: number;
  top: number;
  /** False when part of the explored map lies outside the box. */
  whole: boolean;
}

/** Scale at which a room is easy to read at a glance. Never larger, or the first room alone fills the screen. */
const READABLE = 3;
const EDGE = 16;

/** "near" keeps rooms readable and follows the player; "all" fits everything explored. The same when it all fits. */
export function mapView(
  rooms: readonly Room[],
  here: { x: number; y: number } | undefined,
  box: { width: number; height: number },
  mode: "near" | "all",
): View {
  if (!rooms.length) return { scale: READABLE, left: 0, top: 0, whole: true };
  const x0 = Math.min(...rooms.map((r) => r.x));
  const y0 = Math.min(...rooms.map((r) => r.y));
  const x1 = Math.max(...rooms.map((r) => r.x + r.w));
  const y1 = Math.max(...rooms.map((r) => r.y + r.h));
  const fit = Math.min((box.width - 2 * EDGE) / Math.max(1, x1 - x0), (box.height - 2 * EDGE) / Math.max(1, y1 - y0));
  const scale = mode === "near" ? READABLE : Math.min(READABLE, fit);
  const place = (size: number, from: number, to: number, focus: number) => {
    const length = (to - from) * scale;
    if (length <= size - 2 * EDGE + 0.5) return (size - length) / 2 - from * scale;
    // Centre on the player without showing empty space past the last room.
    return Math.min(EDGE - from * scale, Math.max(size - EDGE - to * scale, size / 2 - focus * scale));
  };
  return {
    scale,
    left: place(box.width, x0, x1, here?.x ?? (x0 + x1) / 2),
    top: place(box.height, y0, y1, here?.y ?? (y0 + y1) / 2),
    whole: scale <= fit + 1e-9,
  };
}

/** Which way an opening leads: the wall of the room it is closest to. */
export function linkSide(room: Room, x: number, y: number): "left" | "right" | "up" | "down" {
  const gaps = [
    ["left", x],
    ["right", room.w - 1 - x],
    ["up", y],
    ["down", room.h - 1 - y],
  ] as const;
  return gaps.reduce((best, gap) => (gap[1] < best[1] ? gap : best))[0];
}
