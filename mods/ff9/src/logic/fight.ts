import type { Battle, Element, Enemy, Fighter } from "../protocol.ts";
import { bestFirst, bestThief, lootLeft, stealLands, worth } from "./steal.ts";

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
}

/** Attack with the weapon in hand, when that has no element of its own. */
const PLAIN: Move = { name: "Attack", elements: [], power: 0, mp: 0, weapon: true };

const WEAKNESS = 1.5;
/** The game plays a summon's short version most of the time, and that one hits for less. */
const SHORT_SUMMON = 2 / 3;
/** A short weapon from the back row. */
const FAR = 0.5;
/** An element the enemy takes half from. */
const HALVED = 0.5;

/** Whether the enemy is weak to it. */
export const hitsWeakness = (move: Move, enemy: Enemy): boolean => move.elements.some((e) => enemy.weak.includes(e));

const isHalved = (move: Move, enemy: Enemy): boolean => move.elements.some((e) => enemy.halves.includes(e));

/** Magic of the ground against something in the air. A weapon's element does not count for this. */
const misses = (move: Move, enemy: Enemy): boolean => !move.weapon && !!enemy.flies && move.elements.includes("Earth");

/** LV4 Holy against a level that does not divide by four. */
const wrongLevel = (move: Move, enemy: Enemy): boolean => move.levels !== undefined && enemy.level % move.levels !== 0;

/** An Attack that gives HP instead: a healing weapon to the living, the Blood Sword to the undead. */
const heals = (who: Fighter, move: Move, enemy: Enemy): boolean => !!move.weapon && !!(enemy.undead ? who.drains && !who.healing : who.healing);

/**
 * The least this move does to an enemy, by Memoria's rules (BattleCalculator.cs):
 * the person's strength or magic, times the move's power less the enemy's defence. Undefined: not known.
 */
export function damage(who: Fighter, move: Move, enemy: Enemy): number | undefined {
  const blow = move.weapon || move.kind === "sword";
  if (!blow && !move.kind) return undefined;
  const [attack, defence] = blow ? [move.weapon ? (who.blow ?? who.strength) : who.strength, enemy.defence] : [who.magic, enemy.magicDefence];
  const weapon = move.weapon ? (who.reversedPower ?? who.weaponPower) : who.weaponPower;
  const power = blow ? weapon !== undefined && weapon + move.power : move.power;
  if (attack === undefined || defence === undefined || power === false) return undefined;
  return (
    Math.max(1, attack) *
    Math.max(1, power - defence) *
    (hitsWeakness(move, enemy) ? WEAKNESS : 1) *
    (isHalved(move, enemy) ? HALVED : 1) *
    (move.kind === "summon" ? SHORT_SUMMON : 1) *
    (move.weapon && who.far ? FAR : 1)
  );
}

const VIVI = 1;
/** More turns than any fight. */
const UNKNOWN = 1e9;

/**
 * The attack to use against a weakness: the fewest turns to beat the enemy, then the weakness, then the cheapest.
 * In ordinary fights a summon has to save more than one turn, or a spell goes first. Moves whose damage
 * is not known come last, strongest first, and after those the ones the enemy takes half from.
 * With "only", the best that person can do in their turn, with or without a weakness: a plain Attack counts too.
 * Friendly monsters are not to be attacked at all.
 */
export function bestMove(battle: Battle, enemy: Enemy, avoid: readonly Element[] = [], only?: Fighter): BestMove | undefined {
  if (battle.friendly) return undefined;
  const bad = new Set<Element>([...avoid, ...enemy.absorbs, ...enemy.immune]);
  const vivi = battle.party.some((f) => f.id === VIVI && canAct(f));
  const options: (BestMove & { turns: number })[] = [];
  for (const who of only ? [only] : battle.party) {
    if (!canAct(who)) continue;
    const plain = only && !who.moves.some((m) => m.weapon) ? [PLAIN] : [];
    for (const move of [...who.moves, ...plain]) {
      if ((!only && !hitsWeakness(move, enemy)) || move.mp > who.mp || move.elements.some((e) => bad.has(e))) continue;
      if ((move.kind === "sword" && !vivi) || misses(move, enemy) || wrongLevel(move, enemy) || heals(who, move, enemy)) continue;
      const hit = damage(who, move, enemy);
      const wait = move.kind === "summon" && !isBoss(battle, enemy) ? 1 : 0;
      options.push({ who, move, turns: hit === undefined ? UNKNOWN + Number(isHalved(move, enemy)) : Math.ceil(enemy.hp / hit) + wait });
    }
  }
  const late = (o: BestMove) => Number(o.move.kind === "summon") * 2 + Number(o.who.ready === false);
  // Free is best; what costs MP should at least use the weakness.
  const off = (o: BestMove) => Number(o.move.mp > 0 && !hitsWeakness(o.move, enemy));
  options.sort(
    (a, b) => a.turns - b.turns || late(a) - late(b) || off(a) - off(b) || (a.turns >= UNKNOWN ? b.move.power - a.move.power : 0) || a.move.mp - b.move.mp,
  );
  const [best] = options;
  return best && { who: best.who, move: best.move };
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

/** Who stands there, in the game's order. Nothing but the name counts, or a second button would tell of a difference the game has not shown. */
export function byName(enemies: Enemy[]): { enemy: Enemy; count: number }[] {
  const names = [...new Set(enemies.map((e) => e.name))];
  return names.map((name) => {
    const same = enemies.filter((e) => e.name === name);
    return { enemy: same[0]!, count: same.length };
  });
}

/** In somebody's turn of an ordinary fight, a steal less likely than this is not worth the turn. */
const FAIR_CHANCE = 0.2;

/**
 * What to put in the big window. Bosses: the steal first, because the chance goes with the fight.
 * While somebody's command menu is open ("turn", a character number) it is about what that person can do.
 */
export function plan(battle: Battle, enemy: Enemy, avoid: readonly Element[] = [], turn?: number) {
  const now = battle.party.find((f) => f.id === turn && canAct(f));
  const thief = now?.thief ? now : bestThief(battle, enemy);
  const loot = bestFirst(lootLeft(enemy.steals, thief, battle.alwaysSteal));
  const move = bestMove(battle, enemy, avoid, now);
  const boss = isBoss(battle, enemy);
  const [best] = loot;
  const fair = !!thief && !!best && best.chance * stealLands(thief, enemy.level, battle.alwaysSteal) >= FAIR_CHANCE;
  const weakness = !!move && hitsWeakness(move.move, enemy);
  const stealFirst = !battle.friendly && !!thief && !!best && (now ? now === thief && (boss || (fair && !weakness)) : boss || !move);
  return { now, thief, loot, move, hero: stealFirst ? ("steal" as const) : move ? ("move" as const) : null };
}
