import type { Battle, Enemy, Fighter } from "../protocol.ts";

/** Follows Memoria's 0058_StealScript.cs: a first roll on level and spirit, then the slots from rare to common. */
export type Thief = Pick<Fighter, "level" | "spirit" | "thief">;

export interface Loot {
  name: string;
  icon?: string;
  teaches: string[];
  rate: number;
  /** Chance per try once the first roll succeeded, 0 to 1. */
  chance: number;
  price: number;
}

/** The chance that Steal gets past the enemy at all. */
export function stealLands(thief: Thief, enemyLevel: number, alwaysSteal = 0): number {
  if (thief.thief?.bandit || alwaysSteal >= 2 || enemyLevel <= 0) return 1;
  const hit = thief.level + thief.spirit;
  if (hit <= 0) return 0;
  // Fails when a number below hit is smaller than a number below the enemy's level.
  let fails = 0;
  for (let roll = 0; roll < hit; roll++) fails += Math.max(0, enemyLevel - 1 - roll);
  return 1 - fails / (hit * enemyLevel);
}

/** What is left, rarest first, each with its real chance. */
export function lootLeft(steals: Enemy["steals"], thief?: Thief, alwaysSteal = 0): Loot[] {
  const loot: Loot[] = [];
  let reached = 1; // the chance that every rarer slot missed
  for (const slot of [...steals].reverse()) {
    if (alwaysSteal >= 1) {
      if (!slot.name) continue;
      loot.push(toLoot(slot, reached));
      reached = 0;
      continue;
    }
    // With Master Thief an empty slot is skipped. Without it, it still uses up its roll.
    if (thief?.thief?.masterThief && !slot.name) continue;
    const rate = thief?.thief?.masterThief ? Math.max(32, slot.rate) : slot.rate;
    const hit = Math.min(1, rate / 256);
    if (slot.name && hit > 0) loot.push(toLoot(slot, reached * hit));
    reached *= 1 - hit;
  }
  return loot;
}

const toLoot = (s: Enemy["steals"][number], chance: number): Loot => ({
  name: s.name ?? "",
  ...(s.icon && { icon: s.icon }),
  teaches: s.teaches ?? [],
  rate: s.rate,
  chance,
  price: s.price ?? 0,
});

/** What one try is worth: price times chance, double when it teaches somebody something. */
export const worth = (l: Loot): number => l.chance * Math.max(1, l.price) * (l.teaches.length ? 2 : 1);

export const bestFirst = (loot: Loot[]): Loot[] => [...loot].sort((a, b) => worth(b) - worth(a));

/** "1 in 4"; above a half "7 in 10". */
export function odds(chance: number): string {
  if (chance >= 0.95) return "Every time";
  if (chance >= 0.55) return `${Math.round(chance * 10)} in 10`;
  if (chance <= 0) return "Not now";
  return `1 in ${Math.round(1 / chance)}`;
}

/** The person to steal with: whoever can act and gets through most often. */
export function bestThief(battle: Battle, enemy: Enemy): Fighter | undefined {
  const lands = (f: Fighter) => stealLands(f, enemy.level, battle.alwaysSteal);
  return battle.party.filter((f) => f.thief && f.up && f.canAct !== false).sort((a, b) => lands(b) - lands(a))[0];
}
