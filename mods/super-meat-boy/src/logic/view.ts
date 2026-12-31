import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";
import { samePlace, type Place } from "./levels.ts";
import { isAPlus } from "./time.ts";

export type Stage = TopicData<typeof protocol, "status">["stage"];
export type Here = Extract<TopicData<typeof protocol, "place">, { active: true }>;
export type Result = Extract<TopicData<typeof protocol, "result">, { active: true }>;

/** Whether the level itself fills the screen: from coming in until the game has left it. */
export const inLevel = (stage: Stage | undefined): boolean => stage === "playing" || stage === "paused" || stage === "finished";

/** The helper reads nothing more in this start of the game; the save file has to do. */
export const gaveUp = (stage: Stage | undefined): boolean => stage === "unsupported" || stage === "stopped";

/** Where the player is, or undefined on the menus. */
export const placeOf = (place: TopicData<typeof protocol, "place"> | undefined): Here | undefined => (place?.active ? place : undefined);

/** The result, when it is one of the level the player is in. */
export const resultHere = (result: TopicData<typeof protocol, "result"> | undefined, place: Place | undefined): Result | undefined =>
  result?.active && samePlace(result, place) ? result : undefined;

export interface Verdict {
  /** The first line under the time. */
  words: "First time" | "New best" | "Same as your best" | "Not your best" | "Done";
  /** Seconds gained on, or lost to, the best time before. */
  by?: number;
  /** Undefined without the A+ time. */
  aPlus?: boolean;
  /** This attempt brought the level its first A+. */
  firstAPlus: boolean;
}
export function verdict({ time, before, first }: Result, par: number | undefined): Verdict {
  const aPlus = par === undefined ? undefined : isAPlus(time, par);
  const firstAPlus = aPlus === true && (before === undefined ? first === true : !isAPlus(before, par!));
  if (before === undefined) return { words: first ? "First time" : "Done", aPlus, firstAPlus };
  if (Math.abs(time - before) < 0.005) return { words: "Same as your best", aPlus, firstAPlus };
  return time < before ? { words: "New best", by: before - time, aPlus, firstAPlus } : { words: "Not your best", by: time - before, aPlus, firstAPlus };
}
