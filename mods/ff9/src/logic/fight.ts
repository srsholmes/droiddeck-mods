import type { Battle, Element, Enemy, Fighter } from "../protocol.ts";
import { bestFirst, bestThief, lootLeft, worth } from "./steal.ts";

export const isBoss = (battle: Battle, enemy: Enemy): boolean => enemy.easyKill || !battle.canFlee;

/** Whether this person can take a turn now. */
export const canAct = (who: Fighter): boolean => who.up && who.canAct !== false;

/** The enemy to show large: the one the player tapped, else the one with the best steal left. */
export function focus(battle: Battle, held: number | null): Enemy | undefined {
  const tapped = battle.enemies.find((e) => e.id === held);
  if (tapped) return tapped;
  const value = (e: Enemy) => Math.max(0, ...lootLeft(e.steals, bestThief(battle, e), battle.alwaysSteal).map(worth));
  return battle.enemies.reduce<Enemy | undefined>((best, e) => (!best || value(e) > value(best) ? e : best), undefined);
}

export interface BestMove {
  who: Fighter;
  move: Fighter["moves"][number];
  element: Element;
}

/** The strongest attack someone can use now that this enemy is weak to. */
export function bestMove(battle: Battle, enemy: Enemy, avoid: readonly Element[] = []): BestMove | undefined {
  const bad = new Set<Element>([...avoid, ...enemy.absorbs, ...enemy.immune, ...enemy.halves]);
  const options: BestMove[] = [];
  for (const who of battle.party) {
    if (!canAct(who)) continue;
    for (const move of who.moves) {
      const element = move.elements.find((e) => enemy.weak.includes(e));
      if (element && move.mp <= who.mp && !move.elements.some((e) => bad.has(e))) options.push({ who, move, element });
    }
  }
  return options.sort((a, b) => b.move.power - a.move.power || a.move.mp - b.move.mp)[0];
}

/** What to put in the big window. Bosses: the steal first, because the chance goes with the fight. */
export function plan(battle: Battle, enemy: Enemy, avoid: readonly Element[] = []) {
  const thief = bestThief(battle, enemy);
  const loot = bestFirst(lootLeft(enemy.steals, thief, battle.alwaysSteal));
  const move = bestMove(battle, enemy, avoid);
  const stealFirst = !!thief && loot.length > 0 && (isBoss(battle, enemy) || !move);
  return { thief, loot, move, hero: stealFirst ? ("steal" as const) : move ? ("move" as const) : null };
}
