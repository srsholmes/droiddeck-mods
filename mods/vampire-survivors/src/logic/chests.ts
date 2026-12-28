import type { Chests, Run } from "./gear.ts";

export type Minute = Chests["minutes"][number];

export interface Ahead {
  /** The next boss chest that can evolve a weapon. */
  next?: { at: number; now: boolean; inSeconds?: number };
  /** The coming minutes that have a chest or something else worth knowing. */
  coming: { at: number; now: boolean; evolves?: boolean; events: string[] }[];
}

const WORDS: [RegExp, string][] = [
  [/SWARM/, "Swarm"],
  [/WALL|CIRCLE|RING/, "You get surrounded"],
];

/** The game's word for an event as ours. Unknown ones are left out, not guessed. */
export const eventWord = (event: string) => WORDS.find(([pattern]) => pattern.test(event))?.[1];

/** Undefined: nothing is known about this stage. */
export function ahead(run: Run, chests: Chests | undefined): Ahead | undefined {
  if (!chests?.minutes.length || run.minute === undefined || run.stage !== chests.stage) return undefined;
  const { minute, time } = run;
  // Some modes run the clock differently. Then the minutes still hold, but a countdown would lie.
  const steady = time !== undefined && Math.abs(Math.floor(time / 60) - minute) <= 1;
  const coming = chests.minutes
    .filter((m) => m.at >= minute)
    .sort((a, b) => a.at - b.at)
    .map((m) => ({ at: m.at, now: m.at === minute, evolves: m.evolves, events: [...new Set((m.events ?? []).map(eventWord).filter((w) => w !== undefined))] }))
    .filter((m) => m.evolves !== undefined || m.events.length);
  const hit = coming.find((m) => m.evolves);
  return { next: hit && { at: hit.at, now: hit.now, inSeconds: steady && !hit.now ? Math.max(0, hit.at * 60 - time) : undefined }, coming };
}

export const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
export const countdown = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
