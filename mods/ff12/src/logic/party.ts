import type { Names } from "../art/battle.ts";
import { ELEMENTS, HIDDEN, PEOPLE } from "../data/words.ts";

export interface Status {
  name: string;
  bad: boolean;
}
/** The statuses in a number, the bad ones first. Only those the player's own files name: the order of the bits is the game's. */
export function statuses(bits: number, names: Names | undefined): Status[] {
  const all = [...(names?.statuses ?? [])].filter(([i]) => (bits >>> i) & 1 && !HIDDEN.includes(i)).map(([, status]) => status);
  return [...all.filter((s) => s.bad), ...all.filter((s) => !s.bad)];
}
/** Whether there is any status a player would want to know of, named or not. */
export const told = (bits: number): boolean => HIDDEN.reduce((left, i) => left & ~(1 << i), bits) !== 0;
export const elements = (bits: number, names: Names | undefined): string[] =>
  ELEMENTS.flatMap((name, i) => ((bits >> i) & 1 ? [names?.elements.get(i) ?? name] : []));

/** Those who have a page: who has joined, or is with you now. The game keeps records of all six from the start, and showing them would tell who comes. */
export function known(
  ids: readonly number[],
  joined: readonly { id: number; joined: boolean }[] | undefined,
  party: readonly { id: number }[] | undefined,
): number[] {
  const met = new Set([...(joined ?? []).filter((m) => m.joined), ...(party ?? [])].map((m) => m.id));
  return ids.filter((id) => id < PEOPLE.length && met.has(id)).sort((a, b) => a - b);
}

export type Health = "well" | "hurt" | "low" | "down";
/** The game itself warns below a quarter. */
export const health = (hp: number, max: number): Health => (hp <= 0 ? "down" : hp * 4 < max ? "low" : hp * 2 < max ? "hurt" : "well");
