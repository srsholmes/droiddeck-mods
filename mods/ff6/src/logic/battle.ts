import type { Tables } from "./tables.ts";

export interface Member {
  id: number;
  name?: string;
  hp?: number;
  mp?: number;
  esper?: number;
  commands?: number[];
  skills?: [number, number][];
}
export interface Enemy {
  uid: number;
  id: number;
  hp?: number;
  maxHp?: number;
  res?: [number, number][];
  robbed?: boolean;
}

export type Effect = "weak" | "half" | "immune" | "absorbs";
const EFFECT: Record<number, Effect> = { 1: "weak", 401: "weak", 2: "half", 402: "half", 3: "immune", 4: "absorbs" };
const TIMES: Record<Effect, number> = { weak: 2, half: 0.5, immune: 0, absorbs: -1 };

const COMMAND = { magic: 7, steal: 10, mug: 11, tools: 14, blitz: 15 };
/** Bioblaster is a poison attack, but the game's tables do not say so. Content id 32. */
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

/** The strongest attack the enemy is weak to, by MP, commands and what is learned. Silence and the like are not sent, so they are not looked at. */
export function bestAttack(enemy: Enemy, party: Member[], bag: Map<number, number>, t: Tables): Attack | undefined {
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
      if (!s || percent < 100) continue;
      if (s.kind === "magic" && can(COMMAND.magic) && who.mp !== undefined && who.mp >= s.mp) offer(who, s.name, s.element, s.power);
      if (s.kind === "blitz" && can(COMMAND.blitz)) offer(who, s.name, s.element, s.power);
    }
    if (can(COMMAND.tools) && bag.get(BIOBLASTER.item)) offer(who, t.names.get(BIOBLASTER.item), BIOBLASTER.element, BIOBLASTER.power);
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

export type Advice = { kind: "steal"; who: Member } | { kind: "attack"; attack: Attack } | { kind: "none" };

/** The gold line. A boss is robbed first: it can only be done while it lives, and only once. */
export function advice(enemy: Enemy, party: Member[], bag: Map<number, number>, t: Tables): Advice {
  const s = steal(enemy, party, t);
  if (t.monsters.get(enemy.id)?.boss && s?.done === false && s.who[0]) return { kind: "steal", who: s.who[0] };
  const attack = bestAttack(enemy, party, bag, t);
  return attack ? { kind: "attack", attack } : { kind: "none" };
}

/** The boss, else the living enemy with the most HP left. */
export function firstEnemy(enemies: Enemy[], t?: Tables): Enemy | undefined {
  const alive = enemies.filter((e) => e.hp !== 0);
  const weight = (e: Enemy) => (t?.monsters.get(e.id)?.boss ? 1e9 : 0) + (e.hp ?? 0);
  return [...(alive.length ? alive : enemies)].sort((a, b) => weight(b) - weight(a))[0];
}
