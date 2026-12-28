import type { Player } from "@mods/gta-de";

/** Inside a building the game's place is not on the map: the last one outside stays, if there was one. */
export function lastOutside(before: Player | undefined, now: Player | undefined): Player | undefined {
  if (!now?.inside) return now;
  return before && { ...before, inside: true };
}
