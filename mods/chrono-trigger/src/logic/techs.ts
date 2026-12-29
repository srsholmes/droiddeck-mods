import type { Tech } from "../art/tables.ts";
import { HEROES, TAUGHT } from "../data/heroes.ts";

/** How many techs each hero knows, by the hero's number. */
export type Known = ReadonlyMap<number, number>;

export const knows = (tech: Tech, known: Known) => tech.by.every(({ hero, needs }) => (known.get(hero) ?? 0) >= needs);

/** From here on the story has been at the End of Time, where Spekkio teaches. */
const TAUGHT_FROM = 72;
/** A tech that would give Spekkio and his magic away: his lesson, or one that comes after it. */
export const secret = (hero: number, nth: number, techs: number, story: number) => TAUGHT.has(hero) && techs < 3 && nth >= 3 && story < TAUGHT_FROM;

/** The next tech a hero learns: its place in the order (1 to 8) and what it costs. Undefined: all are learned. */
export function nextTech(hero: number, techs: number): { nth: number; points: number; taught: boolean } | undefined {
  if (techs >= 8) return undefined;
  return { nth: techs + 1, points: HEROES[hero]!.techPoints[techs]!, taught: techs === 2 && TAUGHT.has(hero) };
}

/** Dual and triple techs of the heroes in front: what they know, and the one that needs the fewest techs more. */
export function together(techs: readonly Tech[], front: readonly number[], known: Known) {
  const theirs = techs.filter((t) => t.by.length > 1 && t.by.every(({ hero }) => front.includes(hero)));
  const lacks = (t: Tech) => t.by.map(({ hero, needs }) => ({ hero, needs, more: Math.max(0, needs - (known.get(hero) ?? 0)) })).filter((l) => l.more > 0);
  const ready = theirs.filter((t) => knows(t, known));
  const next = theirs
    .filter((t) => !knows(t, known))
    .map((tech) => ({ tech, lacks: lacks(tech) }))
    .sort((a, b) => sum(a.lacks) - sum(b.lacks) || a.tech.id - b.tech.id)[0];
  return { ready, next, total: theirs.length };
}
const sum = (l: { more: number }[]) => l.reduce((n, x) => n + x.more, 0);
