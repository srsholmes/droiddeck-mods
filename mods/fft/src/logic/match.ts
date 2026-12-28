import type { Unit } from "../protocol.ts";
import { has } from "./turns.ts";

export type Match = "best" | "good" | "even" | "bad";

export const SIGNS = [
  "Aries",
  "Taurus",
  "Gemini",
  "Cancer",
  "Leo",
  "Virgo",
  "Libra",
  "Scorpio",
  "Sagittarius",
  "Capricorn",
  "Aquarius",
  "Pisces",
  "Serpentarius",
] as const;
export const FACTOR: Record<Match, number> = { best: 1.5, good: 1.25, even: 1, bad: 0.75 };

/**
 * How two star signs go together, as FFT_enhanced.exe 1.5.2 works it out (+0x305178). It cuts both ways.
 * Opposite signs are the best match between people, whatever their sex, and a bad one with a monster.
 */
export function match(a: Pick<Unit, "sign" | "gender">, b: Pick<Unit, "sign" | "gender">): Match | undefined {
  if (a.sign === undefined || b.sign === undefined || !a.gender || !b.gender) return undefined;
  if (a.sign === 12 || b.sign === 12) return "even";
  const apart = Math.abs(a.sign - b.sign);
  if (apart === 6) return a.gender === "monster" || b.gender === "monster" ? "bad" : "best";
  if (apart === 4 || apart === 8) return "good";
  if (apart === 3 || apart === 9) return "bad";
  return "even";
}

export type From = "front" | "side" | "back";

/**
 * Percent of plain weapon attacks this unit does not evade (+0x3055F0 to +0x3059xx). The weapon's own odds,
 * the weather and reactions come on top. Every part is a chance of its own, so they multiply.
 */
export function lands(target: Unit, from: From, attacker?: Unit): number {
  const e = target.evade;
  const helpless = has(target, "disabled", "sleep", "stop", "confused", "charging", "performing");
  const open = helpless || attacker?.sure || (attacker && has(attacker, "invisible"));
  const parry = e.parry && !has(target, "disabled");
  const hand = (shield: number, weapon: number) => (parry && weapon ? weapon : shield);
  const parts = open
    ? []
    : [from === "front" ? e.body : 0, from === "back" ? 0 : hand(e.right, e.parryRight), from === "back" ? 0 : hand(e.left, e.parryLeft), e.accessory];
  let base = 100;
  if (attacker && has(attacker, "blind", "confused")) base >>= 1;
  if (has(target, "defending")) base >>= 1;
  if (parts.some((p) => p >= base)) return 0;
  const share = parts.reduce((all, p) => (all * Math.trunc(((base - p) * 100) / base)) / 100, 1);
  return Math.floor(share * base + 1e-9);
}
