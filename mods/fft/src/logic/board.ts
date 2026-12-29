import type { Fight, Unit } from "../protocol.ts";
import { has } from "./turns.ts";

/**
 * Everyone on the field, in the game's own order of places, so nobody moves on the page and no order is a hint.
 * The page is a companion, not a guide: it shows what the game can show you and never says whom to attack.
 */
export function board({ units }: Pick<Fight, "units">): { yours: Unit[]; enemies: Unit[] } {
  const here = units.filter((u) => !has(u, "crystal", "chest")).sort((a, b) => a.slot - b.slot);
  return { yours: here.filter((u) => u.side === "ally"), enemies: here.filter((u) => u.side === "enemy") };
}

/** A unit tapped by hand. The game uses its places again, so `who` belongs to it. */
export type Tapped = { slot: number; who: number };
export const held = ({ units }: Pick<Fight, "units">, pick: Tapped | undefined): Unit | undefined =>
  pick && units.find((u) => u.slot === pick.slot && u.who === pick.who && !has(u, "crystal", "chest"));
