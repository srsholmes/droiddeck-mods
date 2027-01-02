import type { Blip, Spot } from "@mods/gta-de";
import { isShop } from "./blips.ts";
import { atEdge } from "./geo.ts";

/** The part of the world on the screen. */
export interface View {
  at: Spot;
  /** CSS px to a metre. */
  scale: number;
  width: number;
  height: number;
}
export const onScreen = (v: View, s: Spot): Spot => ({ x: v.width / 2 + (s.x - v.at.x) * v.scale, y: v.height / 2 - (s.y - v.at.y) * v.scale });
export const seen = (v: View, p: Spot) => p.x > -20 && p.y > -20 && p.x < v.width + 20 && p.y < v.height + 20;

/** Where the marker of something far off waits: beside the distance, the buttons and the edges. */
export const kept = (v: View, s: Spot) =>
  atEdge({ x: v.width / 2, y: Math.max(v.height / 2, 96) }, onScreen(v, s), { left: 26, top: 92, right: v.width - 78, bottom: v.height - 26 });

/** Where a marker goes, or nothing when it is not seen. Shops are not kept at the edge, unless one is the target. */
export function placed(v: View, b: Blip, target: Blip | undefined): (Spot & { off: boolean }) | undefined {
  const free = isShop(b) && b !== target;
  const at = free ? { ...onScreen(v, b), off: false } : kept(v, b);
  if (!seen(v, at) || (free && at.x < 250 && at.y < 96)) return undefined; // never under the distance
  return at;
}

/** The mark a finger at this place means: the nearest within a fingertip. */
export function nearest(p: Spot, marks: ReadonlyMap<number, Spot>): number | undefined {
  let [best, id]: [number, number | undefined] = [Infinity, undefined];
  for (const [i, m] of marks) {
    const far = Math.hypot(m.x - p.x, m.y - p.y);
    if (far < best && Math.abs(m.x - p.x) <= 22 && Math.abs(m.y - p.y) <= 22) [best, id] = [far, i];
  }
  return id;
}
