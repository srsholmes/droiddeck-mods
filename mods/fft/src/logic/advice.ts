import type { Fight, Unit } from "../protocol.ts";
import { FACTOR, match, type Match } from "./match.ts";
import { coming, standing } from "./turns.ts";

export interface Foe {
  unit: Unit;
  match: Match | undefined;
}

/** Who the page compares the enemies with: whoever is acting when that is one of yours, else the next of yours to act. */
export function measure(fight: Fight): Unit | undefined {
  const yours = (slot: number | undefined) => fight.units.find((u) => u.slot === slot && u.yours && standing(u));
  const now = yours(fight.acting);
  if (now) return now;
  for (const next of coming(fight.units, fight.acting, 40)) {
    const unit = next.kind === "turn" ? yours(next.slot) : undefined;
    if (unit) return unit;
  }
  return undefined;
}

/** The enemies still standing, best match first, then the lowest health. That is all "best match" means here. */
export function foes(fight: Fight): Foe[] {
  const mine = measure(fight);
  return fight.units
    .filter((u) => u.side === "enemy" && standing(u))
    .map((unit) => ({ unit, match: mine && match(mine, unit) }))
    .sort((a, b) => worth(b) - worth(a) || a.unit.hp - b.unit.hp || a.unit.slot - b.unit.slot);
}
const worth = (f: Foe) => (f.match ? FACTOR[f.match] : 1);

const LINE: Record<Match, string> = {
  best: "you hit half again as hard, and so does it",
  good: "you hit a quarter harder, and so does it",
  even: "your star signs change nothing",
  bad: "you hit a quarter softer, and so does it",
};
export const WORD: Record<Match, string> = { best: "Best match", good: "Good match", even: "Even", bad: "Bad match" };
export const matchLine = (m: Match) => LINE[m];
