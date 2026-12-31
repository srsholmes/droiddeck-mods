// How good a boon, hammer, Hex or gift is in this run: what players agree on, and how it fits the way to play this Aspect.
import type { Game, Guide, Tier } from "../game.ts";
import type { Build } from "./rules.ts";

export const TIERS: Record<Tier, number> = { S: 4, A: 3, B: 2, C: 1, D: 0 };
/** One tier is worth ten points; the best rarity a god offers a bit less, so a good boon beats a rarer weak one. */
const TIER = 10;
const RARITY: Record<string, number | undefined> = { Rare: 3, Epic: 6, Heroic: 8 };
export const rarityWorth = (rarity: string | undefined): number => RARITY[rarity ?? ""] ?? 0;

export interface Worth {
  points: number;
  /** Missing when nobody rated it. */
  tier?: Tier;
  /** Part of the way to play this Aspect. */
  fits: boolean;
  avoid: boolean;
  why?: string;
}

/** The first of a guide's list counts most, and even the last one more than half a tier. */
const placed = (list: readonly string[] | undefined, id: string): number => {
  const at = list?.indexOf(id) ?? -1;
  return at < 0 ? 0 : Math.max(8, 20 - at * 3);
};

const slotOf = (build: Build, id: string): string | undefined => build.rules.traits[id]?.slot;
/**
 * What the run is built on: the first boon of the guide that has a slot, which can be a Cast or a Dash. Without a guide a
 * boon on the Attack or the Special. Undefined once that slot is filled, also with something else. When its god cannot come
 * in this run, the next one of the guide counts.
 */
export function firstNeed(build: Build, guide: Guide | undefined): ((id: string) => boolean) | undefined {
  for (const core of guide?.want.filter((id) => slotOf(build, id)) ?? []) {
    if (build.slots[slotOf(build, core)!] !== undefined) return undefined;
    if (build.isOpen(core)) return (id) => id === core;
  }
  if (build.slots.Melee !== undefined || build.slots.Secondary !== undefined) return undefined;
  return (id) => ["Melee", "Secondary"].includes(slotOf(build, id) ?? "");
}
/** What harms this Aspect is no way to a combo, unless there is no other. */
export const unlessAvoided = (guide: Guide | undefined, ids: string[]): string[] => {
  const fine = ids.filter((id) => !guide?.avoid.includes(id));
  return fine.length ? fine : ids;
};
/** What the run lacks most: its first boon, then a way to refill Magick. */
export const needs = (build: Build, guide: Guide | undefined, id: string): number =>
  firstNeed(build, guide)?.(id) ? 6 : slotOf(build, id) === "Mana" && build.slots.Mana === undefined ? 4 : 0;

/** How much a combo is worth working for, from 0 to 1. The player's own pin always is, a weak combo never. */
export const pull = (game: Pick<Game, "advice">, id: string, pinned: boolean): number =>
  pinned ? 1 : { S: 1, A: 0.8, B: 0.4, C: 0, D: 0 }[game.advice.ratings[id]?.tier ?? "B"];
/** Good enough to steer towards. Weak ones stay in the list of the Build screen. */
export const isWorthy = (game: Pick<Game, "advice">, id: string): boolean => pull(game, id, false) > 0;

export function worth(game: Pick<Game, "advice">, build: Build, guide: Guide | undefined, id: string): Worth {
  const rating = game.advice.ratings[id];
  const tier = rating?.aspects?.[build.run.aspect ?? guide?.aspectId ?? ""] ?? rating?.tier;
  const fit = Math.max(placed(guide?.want, id), placed(guide?.hammers, id), placed(guide?.goals, id));
  const avoid = guide?.avoid.includes(id) ?? false;
  // The line is about most Aspects. Where it speaks against what we say here, it is left out.
  const weak = rating !== undefined && TIERS[rating.tier] <= TIERS.C;
  const turned = avoid ? !weak : weak && tier !== undefined && TIERS[tier] >= TIERS.B;
  return { points: TIERS[tier ?? "B"] * TIER + fit - (avoid ? 40 : 0), tier, fits: fit > 0, avoid, why: turned ? undefined : rating?.why };
}
