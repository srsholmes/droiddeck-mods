import { HOLD, PART_ORDER } from "../data/tips.ts";
import type { Tables } from "./tables.ts";

export interface Member {
  id: number;
  name?: string;
  level?: number;
  hp?: number;
  maxHp?: number;
  mp?: number;
  esper?: number;
  armour?: boolean;
  commands?: number[];
  skills?: [number, number][];
}
export interface Enemy {
  uid: number;
  id: number;
  hp?: number;
  maxHp?: number;
  res?: [number, number][];
  hidden?: boolean;
  robbed?: boolean;
}

export type Effect = "weak" | "half" | "immune" | "absorbs";
const EFFECT: Record<number, Effect> = { 1: "weak", 401: "weak", 2: "half", 402: "half", 3: "immune", 4: "absorbs" };
const TIMES: Record<Effect, number> = { weak: 2, half: 0.5, immune: 0, absorbs: -1 };

/** dualcast is what the relic Soul of Thamasa makes of Magic: the same spells. */
const COMMAND = { magic: 7, dualcast: 31, steal: 10, mug: 11, tools: 14, blitz: 15 };
/** Bioblaster is a poison attack on all enemies, but the game's tables do not say so. Content id 32. */
const BIOBLASTER = { item: 32, element: 6, power: 20 };

/** Live values win over the table: some enemies change theirs during the fight. */
export function effects(enemy: Enemy, t?: Tables): Map<number, Effect> | undefined {
  const list = enemy.res ?? t?.monsters.get(enemy.id)?.res;
  if (!list) return undefined;
  const out = new Map<number, Effect>();
  for (const [element, kind] of list) {
    const e = EFFECT[kind];
    if (e && element >= 1 && element <= 8) out.set(element, e);
  }
  return out;
}

export interface Attack {
  who: Member;
  what: string;
  element: number;
}

/** A part to leave alone: until another part has fallen, also when the game lists no other, as that one may be hiding. */
export const holdBack = (enemy: Enemy, enemies: Enemy[]): boolean => HOLD.has(enemy.id) && !enemies.some((e) => e.uid !== enemy.uid && e.hp === 0);

/** The strongest attack the enemy is weak to, by MP, commands and what is learned. Silence and relics that make spells cheaper are not sent, so they are not looked at. Never one that hits the party too. `single`: nothing that hits all enemies. */
export function bestAttack(enemy: Enemy, party: Member[], bag: Map<number, number>, t: Tables, single = false): Attack | undefined {
  const known = effects(enemy, t);
  if (!known) return undefined;
  let best: (Attack & { score: number }) | undefined;
  const offer = (who: Member, what: string | undefined, element: number | undefined, power: number) => {
    if (!what || !element || known.get(element) !== "weak") return;
    const score = power * TIMES.weak;
    if (!best || score > best.score) best = { who, what, element, score };
  };
  for (const who of party) {
    if (who.hp === 0) continue;
    const can = (c: number) => who.commands?.includes(c) ?? false;
    for (const [id, percent] of who.skills ?? []) {
      const s = t.skills.get(id);
      if (!s || percent < 100 || s.hits === "everyone" || (single && s.hits === "enemies")) continue;
      if (s.kind === "magic" && (can(COMMAND.magic) || can(COMMAND.dualcast)) && who.mp !== undefined && who.mp >= s.mp) offer(who, s.name, s.element, s.power);
      if (s.kind === "blitz" && can(COMMAND.blitz)) offer(who, s.name, s.element, s.power);
      if (s.kind === "magitek" && who.armour) offer(who, s.name, s.element, s.power);
    }
    if (!single && can(COMMAND.tools) && bag.get(BIOBLASTER.item)) offer(who, t.names.get(BIOBLASTER.item), BIOBLASTER.element, BIOBLASTER.power);
  }
  return best && { who: best.who, what: best.what, element: best.element };
}

export interface Steal {
  common?: string;
  rare?: string;
  /** Living members with Steal or Mug. */
  who: Member[];
  /** True, false, or not known. */
  done?: boolean;
}

/** undefined when there is nothing to steal, or the enemy is not in the tables. */
export function steal(enemy: Enemy, party: Member[], t: Tables): Steal | undefined {
  const s = t.monsters.get(enemy.id)?.steal;
  if (!s || (!s.common && !s.rare)) return undefined;
  const who = party.filter((m) => m.hp !== 0 && m.commands?.some((c) => c === COMMAND.steal || c === COMMAND.mug));
  return { ...s, who, done: enemy.robbed };
}

export type Advice = { kind: "steal"; who: Member } | { kind: "attack"; attack: Attack } | { kind: "hold" } | { kind: "none" };

/** The gold line. A boss is robbed first: it can only be done while it lives, and only once. `enemies`: everyone in the fight. */
export function advice(enemy: Enemy, party: Member[], bag: Map<number, number>, t: Tables, enemies: Enemy[] = [enemy]): Advice {
  if (holdBack(enemy, enemies)) return { kind: "hold" };
  const s = steal(enemy, party, t);
  if (t.monsters.get(enemy.id)?.boss && s?.done === false && s.who[0]) return { kind: "steal", who: s.who[0] };
  const spare = enemies.some((e) => e.hp !== 0 && holdBack(e, enemies));
  const attack = bestAttack(enemy, party, bag, t, spare);
  return attack ? { kind: "attack", attack } : { kind: "none" };
}

/** Who can be fought now: alive and in reach. All the living when that leaves nobody. */
export function inReach(enemies: Enemy[]): Enemy[] {
  const alive = enemies.filter((e) => e.hp !== 0);
  const near = alive.filter((e) => !e.hidden);
  return near.length ? near : alive;
}

/** The boss, else the enemy in reach with the most HP left. Of a boss in parts, the one to hit. */
export function firstEnemy(enemies: Enemy[], t?: Tables): Enemy | undefined {
  const alive = inReach(enemies);
  const weight = (e: Enemy) => (HOLD.has(e.id) ? -1e12 : 0) + (t?.monsters.get(e.id)?.boss ? 1e10 : 0) + (PART_ORDER[e.id] ?? 0) * 1e8 + (e.hp ?? 0);
  return [...(alive.length ? alive : enemies)].sort((a, b) => weight(b) - weight(a))[0];
}
