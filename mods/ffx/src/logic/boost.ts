import type { Boosters } from "../protocol.ts";

/** Something is not as usual. A number the game should not hold is left out by the game side, and doesn't count. */
export const isBoosted = (b: Boosters | undefined) =>
  b !== undefined && (b.on.length > 0 || b.deal !== "usual" || (b.speed ?? 1) !== 1 || (b.fights ?? "normal") !== "normal");
