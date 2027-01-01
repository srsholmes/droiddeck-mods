import { FIEND_PICTURE } from "../data/fiends.ts";
import { SPELLS } from "../data/spells.ts";
import type { protocol } from "../protocol.ts";
import type { Element } from "../protocol.ts";
import type { TopicData } from "@mods/kit";

export type Battle = Extract<TopicData<typeof protocol, "battle">, { active: true }>;
export type Party = TopicData<typeof protocol, "party">;
export type Enemy = Battle["enemies"][number];
export type Turn = Battle["turns"][number];

const down = (e: { hp: number; status: string[] }) => e.hp === 0 || e.status.includes("ko");

/** Cid, flying the airship, stands among the enemies. The game marks him with his own picture in the turn list, and he can't be a target. */
export const isCid = (e: { group?: number } | undefined) => e?.group === 3;

/** The enemy to talk about: under the game's cursor, else the one tapped here, else the next to act, else the biggest. */
export function pickTarget(battle: Battle, tapped?: number): Enemy | undefined {
  const up = battle.enemies.filter((e) => !down(e) && !isCid(e));
  const at = (slot?: number) => up.find((e) => e.slot === slot);
  const next = battle.turns.find((t) => t.side === "enemy" && at(t.slot));
  return at(battle.aim) ?? at(tapped) ?? at(next?.slot) ?? [...up].sort((a, b) => b.maxHp - a.maxHp)[0];
}

/** Whether the page may tell what an enemy is weak to. `senses`: the game has something for Sensor to say about it; many are immune. */
export const mayTell = (battle: Battle, enemy: Enemy, when: "always" | "scan", senses: boolean) =>
  when === "always" || enemy.scanned || (battle.sensor && senses);

/** Nul'd or absorbed beats weak: both bits can be set by gear or the script. */
export const weakTo = (e: Enemy): Element[] => e.weak.filter((x) => !e.absorbs.includes(x) && !e.immune.includes(x));

/** "now", "next", "in 3 turns"; undefined when the turn list doesn't reach that far. */
export function whenIs(turns: Turn[], side: Turn["side"], slot: number): { order: number; words: string } | undefined {
  const order = turns.findIndex((t) => t.side === side && t.slot === slot);
  return order < 0 ? undefined : { order, words: order === 0 ? "now" : order === 1 ? "next" : `in ${order} turns` };
}

const CANNOT_CAST = ["ko", "petrify", "silence", "berserk", "confuse", "sleep"];

export type Answer =
  /** Someone in the fight has a spell for it and the MP. No cost is told: weapons can change it. */
  | { kind: "can"; slot: number; name?: string; spell: string; when?: string }
  /** Nobody in the fight, but someone who could be swapped in. */
  | { kind: "bench"; slot: number; name?: string; spell: string }
  | { kind: "nobody" };

/** The strongest spell of these elements that the MP pays for. */
function spellFor(spells: number[], mp: number, elements: Element[]) {
  return spells
    .flatMap((row) => SPELLS[row] ?? [])
    .filter((s) => elements.includes(s.element) && s.mp <= mp)
    .sort((a, b) => b.mp - a.mp)[0];
}

/** Whether someone may have a spell for it after all: theirs are not known, or only the MP is short and a weapon may make it cheaper. */
const mayCast = (spells: number[] | undefined, elements: Element[]) => !spells || spellFor(spells, Infinity, elements) !== undefined;

/**
 * Who can hit the weakness, soonest turn first. It is about spells only: weapons and items are not known here.
 * undefined: the enemy has no weakness, or it is not known whether someone can.
 */
export function whoCanHit(battle: Battle, enemy: Enemy, party: Party | undefined): Answer | undefined {
  const weak = weakTo(enemy);
  if (!weak.length || !party) return undefined;
  const able = battle.party
    .filter((p) => !down(p) && !p.status.some((s) => CANNOT_CAST.includes(s)))
    .map((p) => ({ ...p, spells: p.spells ?? party.members.find((m) => m.slot === p.slot)?.spells }));
  const can = able.flatMap((p) => {
    const spell = spellFor(p.spells ?? [], p.mp, weak);
    if (!spell) return [];
    const when = whenIs(battle.turns, "party", p.slot);
    return {
      order: when?.order ?? 99,
      answer: { kind: "can" as const, slot: p.slot, ...(p.name && { name: p.name }), spell: spell.name, ...(when && { when: when.words }) },
    };
  });
  if (can.length) return can.sort((a, b) => a.order - b.order)[0]!.answer;
  /* an aeon fights alone: nobody can be swapped in */
  const bench = battle.party.some((p) => p.slot >= 8) ? [] : party.members.filter((m) => m.hp > 0 && !battle.party.some((p) => p.slot === m.slot));
  for (const m of bench) {
    const spell = spellFor(m.spells, m.mp, weak);
    if (spell) return { kind: "bench", slot: m.slot, ...(m.name && { name: m.name }), spell: spell.name };
  }
  return [...able, ...bench].some((p) => mayCast(p.spells, weak)) ? undefined : { kind: "nobody" };
}

/** Rikku's name until she takes the mask off; the game shows her masked as long. */
const UNKNOWN = /^\?+$/;

/** The picture beside a turn. Fiends without a painted portrait have none: the game's own plate for them is only the word "mon". */
export function turnPicture(turn: Turn, name: string | undefined, fiend: number | undefined): string | undefined {
  if (turn.side === "party") return turn.slot === 6 && UNKNOWN.test(name ?? "") ? "turn:masked" : turn.slot < 8 ? `turn:${turn.slot}` : `face:${turn.slot}`;
  const picture = fiend === undefined ? undefined : FIEND_PICTURE[fiend];
  return picture === undefined ? undefined : `fiend:${picture}`;
}

/** The fight so far. All enemies met, up or down: "starting" is told from "won", the fallen from those still to come. */
export interface Fight {
  live: boolean;
  /** Nothing is known of it right now, but the game is still in a battle. */
  lost?: true;
  met: readonly Pick<Enemy, "slot" | "name" | "maxHp" | "group" | "letter">[];
}
export const noFight: Fight = { live: false, met: [] };
export function follow(was: Fight, battle: Battle | { active: false } | undefined, at: string | undefined): Fight {
  if (!battle?.active) {
    if (!was.live || (was.lost && at === "battle")) return was;
    return at === "battle" ? { ...was, lost: true } : { live: false, met: was.met };
  }
  /* the next fight may have begun while nothing was known: then others stand in the same places */
  const other = was.lost && battle.enemies.some((e) => was.met.some((m) => m.slot === e.slot && (m.name !== e.name || m.maxHp !== e.maxHp)));
  const before = was.live && !other ? was.met : [];
  const more = battle.enemies
    .filter((e) => !before.some((m) => m.slot === e.slot))
    .map(({ slot, name, maxHp, group, letter }) => ({ slot, name, maxHp, group, letter }));
  return was.live && !was.lost && !more.length ? was : { live: true, met: [...before, ...more] };
}

/** The game has not made its turn list yet: all zeros, which reads as the first of the party twelve times over. */
const unmade = (turns: Turn[]) => turns.length === 12 && turns.every((t) => t.side === "party" && t.slot === 0);

/** The turns still to come. The game's own list keeps an enemy for a while after its fall. */
export const turnsLeft = ({ turns, enemies }: Pick<Battle, "turns" | "enemies">, { met }: Fight): Turn[] =>
  (unmade(turns) ? [] : turns).filter((t) => t.side === "party" || !met.some((m) => m.slot === t.slot) || enemies.some((e) => e.slot === t.slot && !down(e)));

/**
 * "A", "B" ... as in the game's turn list; it stays when another falls. A lone enemy needs none.
 * The game counts bosses apart and writes "Boss", so a lone boss has none and the first of its helpers is "A".
 */
export function letterOf(slot: number, { met }: Fight): string | undefined {
  const me = met.find((m) => m.slot === slot);
  if (met.length < 2 || isCid(me)) return undefined;
  if (me?.group && met.filter((m) => m.group === me.group).length < 2) return undefined;
  return String.fromCharCode(65 + (me?.letter ?? slot));
}
