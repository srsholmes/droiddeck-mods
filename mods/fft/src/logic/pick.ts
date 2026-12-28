import type { Fight, Unit } from "../protocol.ts";
import { foes, measure } from "./advice.ts";
import { standing } from "./turns.ts";

/** A unit tapped by hand. It holds until the next of yours gets the turn, or it falls. */
export interface Pick {
  slot: number;
  who: number;
  turn: string;
}
export const turnOf = (fight: Fight) => {
  const mine = measure(fight);
  return mine ? `${mine.slot}/${mine.who}` : "";
};
export const pickOf = (fight: Fight, unit: Unit): Pick => ({ slot: unit.slot, who: unit.who, turn: turnOf(fight) });

/** The unit on the big sheet: the tapped one while it holds, else the best match. */
export function chosen(fight: Fight, pick: Pick | undefined): Unit | undefined {
  const own = pick?.turn === turnOf(fight) ? fight.units.find((u) => u.slot === pick.slot && u.who === pick.who && standing(u)) : undefined;
  return own ?? foes(fight)[0]?.unit;
}
