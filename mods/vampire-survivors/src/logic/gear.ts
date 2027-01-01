import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

type Of<T extends "build" | "pool" | "items" | "run" | "chests" | "offer" | "hello"> = TopicData<typeof protocol, T>;
export type Build = Of<"build">;
export type Pool = Of<"pool">;
export type Run = Of<"run">;
export type Chests = Of<"chests">;
export type Offer = Of<"offer">;
export type Hello = Of<"hello">;
export type Item = Of<"items">["list"][number];
export type Card = NonNullable<Offer["cards"]>[number];

/** Everything the rules need, looked up by number. */
export interface Gear {
  items: Map<number, Item>;
  /** What is held, with its level. */
  held: Map<number, number>;
  /** Slots still free; undefined when the game does not say. */
  free: { weapon?: number; passive?: number };
  primed?: Set<number>;
  banished: Set<number>;
  /** What level-ups could bring so far; undefined before the first one. */
  offered?: Set<number>;
  collected?: Set<number>;
}

export function gear(items: Map<number, Item>, build: Build, pool: Pool = {}): Gear {
  const left = (slots: number | undefined, used: number) => (slots === undefined ? undefined : Math.max(0, slots - used));
  return {
    items,
    held: new Map([...build.weapons, ...build.passives]),
    free: { weapon: left(build.weaponSlots, build.weapons.length), passive: left(build.passiveSlots, build.passives.length) },
    primed: pool.primed && new Set(pool.primed),
    banished: new Set(pool.banished),
    offered: pool.offered && new Set(pool.offered),
    collected: pool.collected && new Set(pool.collected),
  };
}

/** The ready list as the page shows it, with what it was made from. */
export interface Ready {
  build: Build;
  pool?: Pool;
  primed?: number[];
}

/**
 * The game takes a result off its list as a chest appears, before it is opened, and changes the weapon only when the chest
 * closes. Until then the result stays on ours, or its absence would tell what is in the chest.
 */
export function ready(before: Ready | undefined, build: Build, pool: Pool | undefined): Ready {
  if (!pool?.primed) return { build, pool };
  const now = pool.primed;
  const gone = (id: number) => !now.includes(id) && !pool.banished?.includes(id) && !build.weapons.some(([held]) => held === id);
  const kept = before?.build === build ? (before.primed ?? []).filter(gone) : [];
  return { build, pool, primed: [...now, ...kept] };
}

/** An evolution the player has never had: neither its name nor its picture is shown unasked. */
export const secret = (g: Gear, id: number) => !!g.items.get(id)?.evolved && !g.held.has(id) && !seen(g, id);

export const nameOf = (g: Gear, id: number) => g.items.get(id)?.name ?? "something unknown";

/** The name, or words that give nothing away. */
export const called = (g: Gear, id: number) => (secret(g, id) ? "a new evolution" : nameOf(g, id));

/** A result the player has had before. Without the collection nothing counts as seen. */
export const seen = (g: Gear, id: number) => g.collected?.has(id) ?? false;
