import { PICTURE, ROOM, SIDE } from "./ship-map.ts";

export type Colour = readonly [r: number, g: number, b: number];
const strength = ([r, g, b]: Colour) => Math.max(r, g, b) - Math.min(r, g, b);
export const css = ([r, g, b]: Colour, alpha = 1): string => `rgb(${r} ${g} ${b} / ${alpha})`;

/** The colour of each room's region: the strongest one in its part of the game's own map (RGBA, 240 by 180). Grey ones have none. */
export function roomColours(rgba: Uint8ClampedArray): (Colour | undefined)[] {
  return Array.from({ length: SIDE * SIDE }, (_, n) => {
    const [x0, y0] = [(n % SIDE) * ROOM.w, Math.floor(n / SIDE) * ROOM.h];
    let best: Colour = [0, 0, 0];
    for (let y = y0; y < y0 + ROOM.h; y++)
      for (let x = x0; x < x0 + ROOM.w; x++) {
        const i = 4 * (y * PICTURE.w + x);
        const c: Colour = [rgba[i] ?? 0, rgba[i + 1] ?? 0, rgba[i + 2] ?? 0];
        if (strength(c) > strength(best)) best = c;
      }
    return strength(best) >= 60 ? best : undefined;
  });
}

/** 0 to 360. */
export function hue([r, g, b]: Colour): number {
  const [max, d] = [Math.max(r, g, b), strength([r, g, b])];
  if (!d) return 0;
  const h = max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d;
  return (h * 60 + 360) % 360;
}
/** The place in the list of the colour closest in hue. */
export function closest(list: readonly Colour[], to: Colour): number {
  const apart = (c: Colour) => Math.min(Math.abs(hue(c) - hue(to)), 360 - Math.abs(hue(c) - hue(to)));
  return list.reduce((best, c, i) => (apart(c) < apart(list[best]!) ? i : best), 0);
}
