import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";
import { mapName, type Words } from "./words.ts";

type Goal = TopicData<typeof protocol, "mission">["goals"][number];
type Counts = TopicData<typeof protocol, "counts">;
export type Line = { text: string; state: Goal["state"]; optional: boolean; status?: string | undefined };
export interface Block {
  title: string;
  state: Goal["state"];
  optional: boolean;
  /** What there is to do now. */
  open: Line[];
  /** What is over, the latest first. */
  over: Line[];
}

/** The prologue is no mission for the game and has no name; then the map's stands in, or the chapter's. */
export const title = (m: Pick<TopicData<typeof protocol, "mission">, "name" | "map" | "chapter">, words: Words | undefined) =>
  m.name ?? mapName(words, m.map) ?? m.chapter;

/** The game writes most of these into the text itself: "(Optional) ...", in the player's language. Then nothing is added. */
const mark = <T extends { text: string; optional: boolean }>(t: T): T => ({ ...t, optional: t.optional && !t.text.startsWith("(") });

/** Open goals first, those you must do before those you may; inside each the open tasks first. The game's own order otherwise. */
export function blocks(goals: readonly Goal[]): Block[] {
  const rank = (g: Goal) => (g.state === "active" ? 0 : 2) + (g.optional ? 1 : 0);
  return goals
    .map((goal, at) => ({ goal, at }))
    .sort((a, b) => rank(a.goal) - rank(b.goal) || a.at - b.at)
    .map(({ goal }) => {
      const now = goal.tasks.filter((t) => t.state === "active");
      return {
        title: goal.text,
        state: goal.state,
        optional: mark(goal).optional,
        open: goal.state === "active" ? [...now.filter((t) => !t.optional), ...now.filter((t) => t.optional)].map(mark) : [],
        over: goal.tasks
          .filter((t) => t.state !== "active")
          .reverse()
          .map(mark),
      };
    });
}

export interface Tally {
  name: string;
  value: string;
}
const FOUND = [
  ["runes", "Runes"],
  ["charms", "Bone charms"],
  ["shrines", "Shrines"],
  ["paintings", "Paintings"],
  ["coins", "Coins"],
] as const;
const DONE = [
  ["hostiles", "Hostiles killed"],
  ["civilians", "Civilians killed"],
  ["alarms", "Alarms rung"],
  ["bodies", "Bodies found"],
] as const;

/**
 * What was found in this mission. Without hints only how many, never how many there are; shrines and paintings show up
 * once one is found, since even the row would say that there is one.
 */
export function found(counts: Counts | undefined, hints: boolean): Tally[] {
  return FOUND.flatMap(([key, name]) => {
    const c = counts?.[key];
    if (!c || (!hints && !c.n && (key === "shrines" || key === "paintings")) || (hints && !c.n && c.of === undefined)) return [];
    return [{ name, value: hints && c.of !== undefined ? `${c.n} of ${c.of}` : String(c.n) }];
  });
}

/** What the end screen of the mission will count. Behind hints. */
export function done(counts: Counts | undefined, hints: boolean): Tally[] {
  if (!hints) return [];
  return DONE.flatMap(([key, name]) => (counts?.[key] ? [{ name, value: String(counts[key].n) }] : []));
}
