import type { TopicData } from "@mods/kit";
import { COUNTED, type Counted, type Game, LEVELS, type Level } from "../data/levels.ts";
import type { protocol } from "../protocol.ts";

export type Data<T extends keyof (typeof protocol)["topics"]> = TopicData<typeof protocol, T>;
export type Found = Data<"levels">["list"][number];

export const gameOf = (id: number) => Math.floor(id / 100) as Game;
const IDS = Object.keys(LEVELS).map(Number);

/** How many of one thing were found here. A flight level's gems come with its prizes, each the same: a fifth of them. */
export function foundOf(level: Level, found: Found | undefined, what: Counted): number {
  const n = found?.[what] ?? 0;
  if (what !== "gems" || !level.has.prizes) return n;
  return Math.round((level.has.gems! * Math.min(found?.prizes ?? 0, level.has.prizes)) / level.has.prizes);
}

export interface Count {
  what: Counted;
  found: number;
  of: number;
  left: number;
}
/** What there is to find in a level, gems first, without the kinds it does not have. A flight level counts prizes, not gems. */
export function countsOf(level: Level, found: Found | undefined): Count[] {
  return COUNTED.flatMap((what) => {
    const of = level.has[what] ?? 0;
    if (!of || (what === "gems" && level.has.prizes)) return [];
    const n = foundOf(level, found, what);
    return [{ what, found: n, of, left: Math.max(0, of - n) }];
  });
}
export const isDone = (counts: readonly Count[]) => counts.every((c) => c.left === 0);

export interface Total {
  what: Counted;
  found: number;
  of: number;
}
/** The whole game, as its own guidebook adds it up: prizes are not a number of their own there, and the gems of a bonus level are left out until it is open. */
export function totalsOf(game: Game, list: readonly Found[]): Total[] {
  const levels = IDS.filter((id) => gameOf(id) === game).map((id) => ({
    level: LEVELS[id]!,
    found: list.find((f) => f.id === id),
  }));
  return COUNTED.filter((what) => what !== "prizes").flatMap((what) => {
    const counted = levels.filter(({ level, found }) => found || what !== "gems" || level.kind !== "bonus");
    const of = sum(counted.map(({ level }) => level.has[what] ?? 0));
    return of
      ? [
          {
            what,
            of,
            found: sum(levels.map((l) => foundOf(l.level, l.found, what))),
          },
        ]
      : [];
  });
}
const sum = (numbers: readonly number[]) => numbers.reduce((a, b) => a + b, 0);

export interface Place {
  id: number;
  level: Level;
  visited: boolean;
  counts: Count[];
  done: boolean;
}
export interface World {
  id: number;
  name: string;
  visited: boolean;
  /** Everything in all of its levels was found. */
  done: boolean;
  places: Place[];
}
/** The worlds of a game with their levels, the home world first. The level being played counts as visited at once. */
export function worldsOf(game: Game, list: readonly Found[], here?: number): World[] {
  return IDS.filter((id) => gameOf(id) === game && LEVELS[id]!.world === id).map((id) => {
    const places = IDS.filter((p) => LEVELS[p]!.world === id).map((p) => {
      const found = list.find((f) => f.id === p);
      const counts = countsOf(LEVELS[p]!, found);
      const visited = found !== undefined || p === here;
      return {
        id: p,
        level: LEVELS[p]!,
        visited,
        counts,
        done: visited && isDone(counts),
      };
    });
    return {
      id,
      name: LEVELS[id]!.name,
      visited: places.some((p) => p.visited),
      done: places.every((p) => p.done),
      places,
    };
  });
}
