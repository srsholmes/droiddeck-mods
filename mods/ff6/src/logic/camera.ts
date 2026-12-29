import type { Frame } from "./room.ts";

const TILE = 16;

export interface View {
  /** Device pixels. */
  width: number;
  height: number;
  /** Rows covered by windows at the top and bottom. */
  top: number;
  bottom: number;
}
export interface Camera {
  /** Whole device pixels per game pixel, so the pixels stay square and even. */
  scale: number;
  /** Where the map's tile 0,0 lands, in device pixels. */
  x: number;
  y: number;
}

/**
 * Follows the player inside the frame. `whole` shows the complete frame instead.
 * `wanted` is the number of device pixels per game pixel to follow with.
 */
export function camera(view: View, frame: Frame, player: { x: number; y: number } | undefined, whole: boolean, wanted: number): Camera {
  const free = view.height - view.top - view.bottom;
  const w = frame.w * TILE;
  const h = frame.h * TILE;
  const fit = Math.min(view.width / w, free / h);
  const all = fit >= 1 ? Math.floor(fit) : fit;
  const scale = whole || !player ? Math.min(all, wanted + 1) : Math.max(1, Math.round(wanted));
  const place = (start: number, size: number, from: number, room: number, at?: number) => {
    if (size * scale <= room || at === undefined || whole) return Math.round(from + (room - size * scale) / 2 - start * scale);
    const centred = from + room / 2 - at * scale;
    return Math.round(Math.min(from - start * scale, Math.max(from + room - (start + size) * scale, centred)));
  };
  return {
    scale,
    x: place(frame.x * TILE, w, 0, view.width, player && (player.x + 0.5) * TILE),
    y: place(frame.y * TILE, h, view.top, free, player && (player.y + 0.5) * TILE),
  };
}
