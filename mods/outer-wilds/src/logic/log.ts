import type { Entry, Log } from "../protocol.ts";

const age = (e: Entry) => e.order ?? -1;
const newestFirst = (a: Entry, b: Entry) => age(b) - age(a);

/** The card the last discovery changed. */
export const newest = (entries: readonly Entry[]): Entry | undefined => [...entries].sort(newestFirst)[0];

export interface LooseEnd {
  entry: Entry;
  /** heard: known from a rumour, never visited. more: visited, and the game marks it as unfinished. */
  why: "heard" | "more";
  /** What the player knows about it, from their own notes. */
  line: string;
}

/** Where to go next, newest first. Only what the player's own log says about places it already names. */
export const looseEnds = (entries: readonly Entry[], moreText = "There is more to explore here."): LooseEnd[] =>
  entries
    .filter((e) => e.state === "heard" || e.more)
    .sort(newestFirst)
    .map((entry) =>
      entry.state === "heard" ? { entry, why: "heard", line: entry.facts.at(-1) ?? "You have only heard of it." } : { entry, why: "more", line: moreText },
    );

/** Cards joined to this one by an arrow, each once. */
export function connected(log: Log, id: string): Entry[] {
  const ids = new Set(log.links.flatMap((l) => (l.from === id ? [l.to] : l.to === id ? [l.from] : [])));
  return log.entries.filter((e) => ids.has(e.id));
}

/** A planet's cards: each main card followed by those that hang under it. */
export function cardsOn(entries: readonly Entry[], body: string): Entry[] {
  const here = entries.filter((e) => e.body === body);
  const ids = new Set(here.map((e) => e.id));
  const under = (parent: string): Entry[] => here.filter((e) => e.parent === parent).flatMap((e) => [e, ...under(e.id)]);
  return here.filter((e) => !e.parent || !ids.has(e.parent)).flatMap((e) => [e, ...under(e.id)]);
}
