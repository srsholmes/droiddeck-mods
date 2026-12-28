import type { Item } from "../protocol.ts";
import { DAY } from "./clock.ts";

/** Food that is a net gain: fills you, and does not cost much health or sanity. */
/** Fills you and costs little: no monster meat. */
export const goodToEat = (i: Item) => (i.hunger ?? 0) > 0 && (i.health ?? 0) >= -1 && (i.sanity ?? 0) >= -10 && i.where !== "worn";

/**
 * Days you can live on what you carry, eating the soonest to rot first. Food that rots before its turn comes is not counted.
 * Undefined when the game did not say how fast you get hungry.
 */
export function daysOfFood(items: readonly Item[], hungerPerDay: number | undefined): number | undefined {
  if (!hungerPerDay || hungerPerDay <= 0) return undefined;
  let days = 0;
  for (const i of items.filter(goodToEat).sort((a, b) => (a.rots ?? Infinity) - (b.rots ?? Infinity))) {
    const feeds = ((i.hunger ?? 0) * i.n) / hungerPerDay;
    const until = i.rots === undefined ? Infinity : i.rots / DAY;
    days = Math.max(days, Math.min(days + feeds, until));
  }
  return days;
}

/** Food that is going off, soonest first. One entry per kind: the stack that goes first, with how many of the kind you carry (`n`) and how many go first (`first`). */
export function spoilingFirst(items: readonly Item[]): (Item & { first: number })[] {
  const byId = new Map<string, Item & { first: number }>();
  for (const i of items) {
    if (i.rots === undefined || i.hunger === undefined) continue;
    const seen = byId.get(i.id);
    const own = { ...i, first: i.n };
    if (!seen) byId.set(i.id, own);
    else if (i.rots === seen.rots) byId.set(i.id, { ...seen, n: i.n + seen.n, first: i.n + seen.first });
    else byId.set(i.id, { ...(i.rots < seen.rots! ? own : seen), n: i.n + seen.n });
  }
  return [...byId.values()].sort((a, b) => a.rots! - b.rots!);
}

export type Freshness = "fresh" | "stale" | "spoiled";
export const freshness = (fresh: number): Freshness => (fresh <= 0.2 ? "spoiled" : fresh < 0.5 ? "stale" : "fresh");

/** The best thing in your bags to eat for one meter; a small bonus for what rots soon. Undefined when nothing helps. */
export function bestFor(items: readonly Item[], meter: "hunger" | "health" | "sanity"): Item | undefined {
  const score = (i: Item) => (i[meter] ?? 0) + (i.rots !== undefined && i.rots < DAY ? 1 : 0);
  return items
    .filter((i) => i.where !== "worn" && (i[meter] ?? 0) > 0 && (i.health ?? 0) >= (meter === "health" ? 1 : -1))
    .sort((a, b) => score(b) - score(a))[0];
}

/** Everything to eat in your bags, stack by stack, what is least fresh first and what never rots last. */
export const larder = (items: readonly Item[]): Item[] =>
  items.filter((i) => i.hunger !== undefined && i.where !== "worn").sort((a, b) => (a.fresh ?? 2) - (b.fresh ?? 2));
