import { CACHES, type Cache } from "../data/caches.ts";
import { chapterOf } from "../data/chapters.ts";

export function cachesOfChapter(key: string): Cache[] {
  return CACHES.filter((c) => chapterOf(c.map)?.key === key);
}

/** Your latest tick in this chapter that the game's own list does not have: the one "Undo tick" takes back. */
export function lastOpenTick(key: string, ticked: ReadonlySet<string>, written: readonly string[]): string | undefined {
  const here = new Set(cachesOfChapter(key).map((c) => c.id));
  return [...ticked].filter((id) => here.has(id) && !written.includes(id)).at(-1);
}

export interface Hint {
  id: string;
  metres: number;
  level: "above" | "below" | "level";
}

/** 1 unit is 1/16 foot in the game's own scale for people and rooms, so about 1.9 cm. */
const METRES = 0.01905;

/** "status" prints where the view is (read in engine.dll), which is this far over your feet when standing. */
const EYES = 64;

/** The nearest cache on this map you have not found. Undefined when there is none, or we do not know where you are. */
export function nearest(map: string, at: readonly [number, number, number] | undefined, found: ReadonlySet<string>): Hint | undefined {
  if (!at) return undefined;
  const feet = at[2] - EYES;
  const ranked = CACHES.filter((c) => c.map === map && !found.has(c.id))
    .map((c) => ({ c, d: Math.hypot(c.at[0] - at[0], c.at[1] - at[1], c.at[2] - feet) }))
    .sort((a, b) => a.d - b.d);
  const best = ranked[0];
  if (!best) return undefined;
  const up = best.c.at[2] - feet;
  return { id: best.c.id, metres: Math.round(best.d * METRES), level: up > 96 ? "above" : up < -96 ? "below" : "level" };
}
