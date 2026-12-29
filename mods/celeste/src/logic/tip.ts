import { ANYWHERE, TIPS, WIND, type Tip } from "../data/tips.ts";
import type { Room } from "../protocol.ts";

/** In Celeste a few deaths are how you learn a room. The offer comes when it is more than that. */
export const DEATHS_BEFORE_TIP = 12;

export function tipFor(room: Room | undefined, here: string, deaths: number): Tip | undefined {
  if (deaths < DEATHS_BEFORE_TIP) return undefined;
  if (!room || room.n !== here) return ANYWHERE; // the room's list is not here yet, or cannot be read
  const things = new Set(room.things);
  return TIPS.find((t) => t.things.some((name) => things.has(name))) ?? (room.wind ? WIND : ANYWHERE);
}
