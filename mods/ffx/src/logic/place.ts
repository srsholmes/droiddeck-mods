import { PRIMERS, type Primer } from "../data/primers.ts";
import { ROOMS } from "../data/rooms.ts";

const words = (s: string): string[] => s.toLowerCase().match(/[\p{L}\d]+/gu) ?? [];

/**
 * "Macalania Woods" and "Central": the game's own name for the area, ours for the part of it. No part when the game
 * names one itself ("Salvage Ship - Surface"): ours could only repeat it or disagree.
 */
export function placeName(room: number, area?: string): { title: string; part?: string } {
  const known = ROOMS[room];
  const [head, part] = known?.split(" · ") ?? [];
  const title = area || head || "Somewhere in Spira";
  if (/ - /.test(title) || words(part ?? known ?? "").every((w) => words(title).includes(w))) return { title };
  return part ? { title, part } : known && known !== title && area ? { title, part: known } : { title };
}

const NUMERALS = "I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI XXII XXIII XXIV XXV XXVI".split(" ");
export interface MissingPrimer extends Primer {
  numeral: string;
}

const missing = (found: number): MissingPrimer[] => PRIMERS.flatMap((p, i) => ((found >> i) & 1 ? [] : [{ ...p, numeral: NUMERALS[i]! }]));

/** Primers not found yet that lie in this room. */
export const primersHere = (found: number, room: number) => missing(found).filter((p) => p.rooms.includes(room));

/** The first one not found that lies somewhere else and can still be had. It may be ahead in the story, so only for those who asked. */
export const nextPrimer = (found: number, room: number, story: number) => missing(found).find((p) => !p.rooms.includes(room) && !(p.lost && story >= p.lost));
