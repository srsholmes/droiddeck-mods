import type { Player } from "../protocol.ts";

export interface Memory {
  /** Where to draw you. */
  show?: Player;
  /** Last place outside in this save. */
  street?: Player;
  /** The message that was there before the game went live: it may be of another save. */
  old?: Player;
}
/** live: messages come from inside a save. quiet: nothing comes for a while, but it is still that save. away: no save, or none we know of. */
export type Contact = "live" | "quiet" | "away";

/** Inside a building the game's place is not on the map: the last one outside stays, if there was one in this save. */
export function lastOutside(before: Memory, now: Player | undefined, contact: Contact): Memory {
  const outside = now?.inside ? undefined : now;
  if (contact === "quiet") return { ...before, show: before.show ?? outside };
  if (contact === "away") return { show: outside ?? before.show, old: now };
  if (!now || now === before.old) return { ...before, show: outside };
  if (outside) return { show: outside, street: outside };
  return { show: before.street && { ...before.street, inside: true }, street: before.street };
}
