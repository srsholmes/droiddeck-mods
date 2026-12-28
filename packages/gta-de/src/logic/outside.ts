import type { Player } from "../protocol.ts";

export interface Memory {
  /** Where to draw you. */
  show?: Player;
  /** Last place outside in this save. */
  street?: Player;
  /** The message that was there before the game went live: it may be of another save. */
  old?: Player;
}

/** Inside a building the game's place is not on the map: the last one outside stays, if there was one in this save. */
export function lastOutside(before: Memory, now: Player | undefined, live: boolean): Memory {
  const outside = now?.inside ? undefined : now;
  if (!live) return { show: outside ?? before.show, old: now };
  if (!now || now === before.old) return { ...before, show: outside };
  if (outside) return { show: outside, street: outside };
  return { show: before.street && { ...before.street, inside: true }, street: before.street };
}
