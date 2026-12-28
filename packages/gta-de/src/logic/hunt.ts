import type { Group } from "../protocol.ts";
import { bearing, compass, distance, type Spot } from "./geo.ts";

export interface Find extends Spot {
  kind: string;
  z: number;
  metres: number;
  /** "north-east" */
  way: string;
}

/** Collectibles still out there, nearest first. */
export function nearestLeft(groups: readonly Group[], me: Spot, kinds: ReadonlySet<string>, most: number): Find[] {
  return groups
    .filter((g) => kinds.has(g.kind))
    .flatMap((g) => g.items.map(([x, y, z]) => ({ kind: g.kind, x, y, z, metres: distance(me, { x, y }), way: compass(bearing(me, { x, y })) })))
    .sort((a, b) => a.metres - b.metres)
    .slice(0, most);
}

/** How many are left. The game's own count is right; what lies in the world is second best. Undefined when neither is known. */
export const left = (g: Group): number | undefined => (g.found === undefined ? g.left : Math.max(0, g.total - g.found));
