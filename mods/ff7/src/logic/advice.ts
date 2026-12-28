import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";
import { itemName, type Names } from "./archive.ts";
import { learned, type Tables } from "./tables.ts";

export type Battle = TopicData<typeof protocol, "battle">;
export type Party = TopicData<typeof protocol, "party">;
export type EnemyType = Battle["types"][number];

const ELEMENTS = [
  "Fire",
  "Ice",
  "Lightning",
  "Earth",
  "Poison",
  "Gravity",
  "Water",
  "Wind",
  "Holy",
  "Healing",
  "Cutting",
  "Hitting",
  "Punching",
  "Shooting",
  "Shouting",
];
const HEALING = 9;
/** Elements a spell or summon can have. */
const MAGIC_ELEMENTS = 9;

export interface Leanings {
  weak: string[];
  half: string[];
  none: string[];
  heals: string[];
  /** Cure and potions harm it, as they do the undead. */
  hurtByHealing: boolean;
}

export function leanings(type: EnemyType): Leanings {
  // Healing is not an attack, so it is not in the lists. Absorbing (6) turns any hit around (0x5DB593): this one then hurts.
  const pick = (...rates: number[]) => type.elements.filter(([e, r]) => rates.includes(r) && e !== HEALING && ELEMENTS[e]).map(([e]) => ELEMENTS[e]!);
  return { weak: pick(0, 2), half: pick(4), none: pick(5), heals: pick(6, 7), hurtByHealing: type.elements.some(([e, r]) => e === HEALING && r === 6) };
}

export type Tip =
  | { kind: "spell"; attack: number; element: string; member: number; mp: number; summon: boolean }
  | { kind: "nobody"; elements: string[] }
  | { kind: "no weakness" }
  /** We know the weakness but not who can use it: the game's tables or the party did not arrive, or it is weak to a kind of weapon. */
  | { kind: "unknown"; elements: string[] };

/** What to use on this enemy: the strongest spell on its weak point that someone standing can pay for. */
export function tipFor(type: EnemyType, party: Party["members"], live: Battle["party"], tables: Tables | undefined): Tip {
  const rate = new Map(type.elements);
  const elements = leanings(type).weak;
  if (!elements.length) return { kind: "no weakness" };
  if (!tables || !party.length) return { kind: "unknown", elements };
  let best: { score: number; tip: Tip } | undefined;
  for (const member of party) {
    const now = live.find((l) => l.slot === member.slot);
    if ((now?.hp ?? member.hp) <= 0) continue;
    for (const [, materia, ap] of member.materia) {
      for (const attack of learned(tables, materia, ap)) {
        const a = tables.attacks[attack];
        if (!a?.hurts || a.mp > (now?.mp ?? member.mp)) continue;
        const mine = Array.from({ length: MAGIC_ELEMENTS }, (_, e) => e).filter((e) => (a.elements >> e) & 1);
        const rates = mine.map((e) => rate.get(e));
        const hit = mine.find((e) => rate.get(e) === 0 || rate.get(e) === 2);
        if (hit === undefined || rates.some((r) => r === 5 || r === 6 || r === 7)) continue;
        // a spell first: a summon works only as often in a fight as its materia's level
        const summon = tables.materia[materia]?.kind === "summon";
        const score = (rates.includes(0) ? 10000 : 0) + (summon ? 0 : 1000) + a.power;
        if (!best || score > best.score) best = { score, tip: { kind: "spell", attack, element: ELEMENTS[hit]!, member: member.slot, mp: a.mp, summon } };
      }
    }
  }
  const castable = type.elements.some(([e, r]) => e < MAGIC_ELEMENTS && (r === 0 || r === 2));
  return best?.tip ?? { kind: castable ? "nobody" : "unknown", elements };
}

/** "Fire", "Fire and Ice", "Fire, Ice and Wind". */
export function list(words: string[]): string {
  return words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/** The enemy the screen is about: the one tapped while it stands, else the toughest one standing. */
export function focusOf(battle: Battle, tapped: number | undefined) {
  const alive = battle.enemies.filter((e) => e.hp > 0);
  return alive.find((e) => e.slot === tapped) ?? alive.reduce<(typeof alive)[number] | undefined>((a, b) => (a && a.maxHp >= b.maxHp ? a : b), undefined);
}

/** Two of a kind get a letter, as in the game. */
export function enemyNames(battle: Battle): Map<number, string> {
  const out = new Map<number, string>();
  for (const e of battle.enemies) {
    const name = battle.types.find((t) => t.type === e.type)?.name ?? "Enemy";
    const same = battle.enemies.filter((o) => o.type === e.type);
    out.set(e.slot, same.length > 1 ? `${name} ${String.fromCharCode(65 + same.indexOf(e))}` : name);
  }
  return out;
}

export interface Loot {
  steal: string[];
  drop: string[];
  always: string[];
  morph?: string;
}

export function lootOf(type: EnemyType, names: Names | undefined): Loot {
  const pick = (want: (chance: number) => boolean) => [
    ...new Set(
      type.loot
        .filter(([chance]) => want(chance))
        .map(([, id]) => itemName(names, id))
        .filter((n) => n !== undefined),
    ),
  ];
  return {
    steal: pick((c) => c >= 128),
    always: pick((c) => c < 128 && c >= 63),
    drop: pick((c) => c < 63),
    morph: type.morph === undefined ? undefined : itemName(names, type.morph),
  };
}

/** How much harder a hit from behind is, when that is worth saying (double is normal). */
export function fromBehind(type: EnemyType): number | undefined {
  return type.back !== undefined && type.back > 16 ? type.back / 8 : undefined;
}
