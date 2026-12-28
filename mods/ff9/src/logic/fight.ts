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

type Move = Fighter["moves"][number];

export interface BestMove {
  who: Fighter;
  move: Move;
  element: Element;
}

const WEAKNESS = 1.5;
/** The game plays a summon's short version most of the time, and that one hits for less. */
const SHORT_SUMMON = 2 / 3;

/**
 * The least this move does to an enemy that is weak to it, by Memoria's rules (BattleCalculator.cs):
 * the person's strength or magic, times the move's power less the enemy's defence. Undefined: not known.
 */
export function damage(who: Fighter, move: Move, enemy: Enemy): number | undefined {
  const blow = move.weapon || move.kind === "sword";
  if (!blow && !move.kind) return undefined;
  const [attack, defence] = blow ? [who.strength, enemy.defence] : [who.magic, enemy.magicDefence];
  const power = blow ? who.weaponPower !== undefined && who.weaponPower + move.power : move.power;
  if (attack === undefined || defence === undefined || power === false) return undefined;
  return Math.max(1, attack) * Math.max(1, power - defence) * WEAKNESS * (move.kind === "summon" ? SHORT_SUMMON : 1);
}

const VIVI = 1;
const UNKNOWN = Number.MAX_SAFE_INTEGER;

/**
 * The attack to use against a weakness: the fewest turns to beat the enemy, then the cheapest.
 * In ordinary fights a summon has to save more than one turn, or a spell goes first. Moves whose damage
 * is not known come last, strongest first.
 */
export function bestMove(battle: Battle, enemy: Enemy, avoid: readonly Element[] = []): BestMove | undefined {
  const bad = new Set<Element>([...avoid, ...enemy.absorbs, ...enemy.immune, ...enemy.halves]);
  const vivi = battle.party.some((f) => f.id === VIVI && canAct(f));
  const options: (BestMove & { turns: number })[] = [];
  for (const who of battle.party) {
    if (!canAct(who)) continue;
    for (const move of who.moves) {
      const element = move.elements.find((e) => enemy.weak.includes(e));
      if (!element || move.mp > who.mp || move.elements.some((e) => bad.has(e))) continue;
      if (move.kind === "sword" && !vivi) continue;
      const hit = damage(who, move, enemy);
      const wait = move.kind === "summon" && !isBoss(battle, enemy) ? 1 : 0;
      options.push({ who, move, element, turns: hit === undefined ? UNKNOWN : Math.ceil(enemy.hp / hit) + wait });
    }
  }
  const late = (o: BestMove) => Number(o.move.kind === "summon") * 2 + Number(o.who.ready === false);
  options.sort((a, b) => a.turns - b.turns || late(a) - late(b) || (a.turns === UNKNOWN ? b.move.power - a.move.power : 0) || a.move.mp - b.move.mp);
  const [best] = options;
  return best && { who: best.who, move: best.move, element: best.element };
}

/**
 * The fight to show. The game can hide every enemy for a moment, during a summon or right after the last blow:
 * the ones shown before stay until others arrive or the fight ends.
 */
export function hold(last: Battle | undefined, now: Battle): Battle {
  return last && now.enemies.length === 0 && last.scene === now.scene ? { ...now, enemies: last.enemies } : now;
}

export interface Group {
  /** The game's numbers of everyone in it; the first is the one to show. */
  ids: number[];
  name: string;
  label: string;
}

/** Enemies that would show the same page count as one button. Same name but robbed already: numbered. */
export function groups(enemies: Enemy[]): Group[] {
  const key = (e: Enemy) => JSON.stringify([e.name, e.level, e.weak, e.steals]);
  const found = new Map<string, Group>();
  for (const e of enemies) {
    const group = found.get(key(e));
    if (group) group.ids.push(e.id);
    else found.set(key(e), { ids: [e.id], name: e.name, label: e.name });
  }
  const all = [...found.values()];
  return all.map((g) => {
    const same = all.filter((o) => o.name === g.name);
    return same.length > 1 ? { ...g, label: `${g.name} ${same.indexOf(g) + 1}` } : g;
  });
}

/** What to put in the big window. Bosses: the steal first, because the chance goes with the fight. */
export function plan(battle: Battle, enemy: Enemy, avoid: readonly Element[] = []) {
  const thief = bestThief(battle, enemy);
  const loot = bestFirst(lootLeft(enemy.steals, thief, battle.alwaysSteal));
  const move = bestMove(battle, enemy, avoid);
  const stealFirst = !!thief && loot.length > 0 && (isBoss(battle, enemy) || !move);
  return { thief, loot, move, hero: stealFirst ? ("steal" as const) : move ? ("move" as const) : null };
}
