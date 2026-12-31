import type { Chests, Run } from "./gear.ts";

export type Minute = Chests["minutes"][number];

export interface Ahead {
  /** The next boss chest that can evolve a weapon. */
  next?: {
    at: number;
    now: boolean;
    inSeconds?: number;
    /** The game rolls for it, so it may not come. */
    maybe?: boolean;
    /** The next certain one, when this one may not come, or when it is due now: it may be open already, which the page can't see. */
    sure?: number;
  };
  /** The coming minutes that have a chest or something else worth knowing. */
  coming: { at: number; now: boolean; evolves?: boolean; maybe?: boolean; events: string[] }[];
}

const WORDS: [RegExp, string][] = [
  [/SWARM/, "Swarm"],
  [/WALL|CIRCLE|RING/, "You get surrounded"],
];

/** The game's word for an event as ours. Unknown ones are left out, not guessed. */
export const eventWord = (event: string) => WORDS.find(([pattern]) => pattern.test(event))?.[1];

/** The minutes from `from` to `to` of an endless run, whose plan starts again every `cycle` minutes. */
function again(minutes: Minute[], cycle: number, from: number, to: number): Minute[] {
  const list: Minute[] = [];
  for (let at = from; at <= to; at++) list.push(...minutes.filter((m) => m.at === at % cycle).map((m) => ({ ...m, at })));
  return list;
}

/** What is planned from this minute on; in an endless run for one round ahead. */
function planned(run: Run, minutes: Minute[], minute: number): Minute[] {
  const { cycle, cycles } = run;
  if (cycle && cycles) return again(minutes, cycle, minute, minute + cycle - 1);
  // The first round ends where the stage says so, which is not always after `cycle` minutes.
  const end = cycle && minutes.find((m) => m.events?.includes("CYCLE_COMPLETE"))?.at;
  if (!cycle || !end) return minutes.filter((m) => m.at >= minute).sort((a, b) => a.at - b.at);
  const first = minutes.filter((m) => m.at >= minute && m.at < end).sort((a, b) => a.at - b.at);
  return [...first, ...again(minutes, cycle, Math.max(minute, end), minute + cycle - 1)];
}

/** Undefined: nothing is known about this stage. */
export function ahead(run: Run, chests: Chests | undefined): Ahead | undefined {
  const { time } = run;
  // The game's own minute is 0 for the first minute of every further round. The clock goes on.
  const minute = run.cycles && !run.minute ? time && Math.floor(time / 60) : run.minute;
  if (!chests?.minutes.length || minute === undefined || run.stage !== chests.stage) return undefined;
  // Some modes run the clock differently. Then the minutes still hold, but a countdown would lie.
  const steady = time !== undefined && Math.abs(Math.floor(time / 60) - minute) <= 1;
  const coming = planned(run, chests.minutes, minute)
    .map((m) => ({
      at: m.at,
      now: m.at === minute,
      evolves: m.evolves,
      maybe: (m.chance ?? 100) < 100 || undefined,
      events: [...new Set((m.events ?? []).map(eventWord).filter((w) => w !== undefined))],
    }))
    .filter((m) => m.evolves !== undefined || m.events.length);
  const hit = coming.find((m) => m.evolves);
  if (!hit) return { coming };
  const inSeconds = steady && !hit.now ? Math.max(0, hit.at * 60 - time) : undefined;
  const sure = hit.maybe || hit.now ? coming.find((m) => m !== hit && m.evolves && !m.maybe)?.at : undefined;
  return { next: { at: hit.at, now: hit.now, inSeconds, maybe: hit.maybe, sure }, coming };
}

export const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
export const countdown = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
