import { JOBS } from "../data/jobs.ts";
import type { Names } from "../archive/store.ts";
import type { Element, Status, Unit } from "../protocol.ts";
import { jobRow } from "./jobs.ts";

type Someone = { who: number; name?: number | undefined; job: number };
const FIRST_MONSTER = 0x5e;
/** People with a number of their own, for when the game's names are not there. From ivalice-trainer (MIT), checked by it in the game. */
const PEOPLE: Record<number, string> = {
  1: "Ramza",
  2: "Ramza",
  3: "Ramza",
  13: "Orlandeau",
  15: "Reis",
  22: "Mustadio",
  26: "Marach",
  30: "Agrias",
  31: "Beowulf",
  41: "Rapha",
  42: "Meliadoul",
  50: "Cloud",
};
/** Generic soldiers and monsters share these numbers. */
const GENERIC = 0x80;

export function jobName(job: number, names?: Names): string {
  const known = names?.jobs?.[job];
  if (known) return known;
  const row = jobRow(job);
  return row !== undefined ? JOBS[row]!.name : job >= FIRST_MONSTER ? "Monster" : `Job ${job}`;
}

/** What to call someone: a name if the game's texts gave one, else the job. */
export function called(who: Someone, names?: Names): string {
  const own = who.name === undefined ? undefined : names?.people?.[who.name];
  return own ?? PEOPLE[who.who] ?? jobName(who.job, names);
}

/** Enemies go by their job, as on the field; people of the story by their name. */
export const unitName = (u: Unit, names?: Names) => (u.side === "enemy" && u.who >= GENERIC ? jobName(u.job, names) : called(u, names));

const WORDS: Partial<Record<Status, string>> = {
  undead: "Undead",
  jumping: "In the air",
  defending: "Defending",
  performing: "Performing",
  stone: "Stone",
  traitor: "Changed sides",
  blind: "Blind",
  confused: "Confused",
  silenced: "Silenced",
  vampire: "Vampire",
  oil: "Oil: fire hits double",
  floating: "Floating",
  reraise: "Reraise",
  invisible: "Invisible",
  berserk: "Berserk",
  chicken: "Chicken",
  toad: "Toad",
  critical: "Nearly down",
  poison: "Poison",
  regen: "Regen",
  protect: "Protect",
  shell: "Shell",
  haste: "Haste",
  slow: "Slow",
  stop: "Stop",
  wall: "Wall",
  faith: "Faith",
  atheist: "Atheist",
  charm: "Charmed",
  sleep: "Asleep",
  immobile: "Can’t move",
  disabled: "Can’t act",
  reflect: "Reflect",
  doom: "Doom",
};
/** Charging is told with its spell, and the fallen are not on the page. */
export const statusWords = (list: readonly Status[]) => list.flatMap((s) => WORDS[s] ?? []);

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
export const elements = (list: readonly Element[]) => list.map(cap).join(", ");

/** What it wears, by name. Items without a name are left out, and undefined means nothing can be said. */
export function wears(u: Unit, names?: Names): string | undefined {
  const known = u.wears.flatMap((id) => names?.items?.[id] ?? []);
  return known.length ? known.join(", ") : undefined;
}
