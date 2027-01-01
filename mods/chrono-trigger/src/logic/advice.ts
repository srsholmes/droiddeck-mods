import type { Tech } from "../art/tables.ts";
import { BIG, LAST, ONE_AT_A_TIME } from "../data/tips.ts";
import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";
import { AYLA } from "../data/heroes.ts";
import { knows, type Known } from "./techs.ts";

export type Battle = TopicData<typeof protocol, "battle">;
export type Foe = Battle["foes"][number];
export type Friend = Battle["friends"][number];

export const ELEMENTS = ["Lightning", "Shadow", "Water", "Fire"] as const;

/** What an element does to an enemy, from the byte the game keeps: 4 is normal. */
export function effect(value: number): "weak" | "normal" | "resists" | "nothing" | "absorbs" {
  if (value >= 0x80) return "absorbs";
  if (value === 0) return "nothing";
  return value < 4 ? "weak" : value > 4 ? "resists" : "normal";
}

export interface Reading {
  weak: number[];
  resists: number[];
  nothing: number[];
  absorbs: number[];
  normal: number[];
}
/** The four elements sorted by what they do, weakest spot first. */
export function read(foe: Foe): Reading {
  const r: Reading = { weak: [], resists: [], nothing: [], absorbs: [], normal: [] };
  foe.elements.forEach((v, i) => r[effect(v)].push(i));
  r.weak.sort((a, b) => foe.elements[a]! - foe.elements[b]!);
  return r;
}

/** The elements the page tells to use: the weak spots, else the few that still hurt. */
export const toUse = (r: Reading): number[] => (r.weak.length ? r.weak : r.normal.length < 3 ? r.normal : []);

/** The one line that matters most. */
export function headline(r: Reading): { small: string; big: string; element?: number } {
  if (r.weak.length) return { small: "Weak to", big: words(r.weak), element: r.weak[0]! };
  if (r.absorbs.length === 4) return { small: "Magic", big: "heals it" };
  if (r.nothing.length === 4) return { small: "Magic", big: "does nothing" };
  const use = toUse(r);
  if (use.length) return { small: "Use", big: words(use, "or"), element: use[0]! };
  return { small: "It has", big: "no weakness" };
}
/** "Fire", "Fire and Water", "Fire, Water and Shadow". */
export function words(elements: readonly number[], last: "and" | "or" = "and"): string {
  const all = elements.map((e) => ELEMENTS[e]!);
  return all.length < 2 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} ${last} ${all.at(-1)}`;
}

/** What to stay away from, the worst first. */
export function warnings(r: Reading): string[] {
  const out: string[] = [];
  if (r.absorbs.length && r.absorbs.length < 4) out.push(`${words(r.absorbs)} ${r.absorbs.length > 1 ? "heal" : "heals"} it`);
  if (r.nothing.length && r.nothing.length < 4) out.push(`${words(r.nothing)} ${r.nothing.length > 1 ? "do" : "does"} nothing`);
  if (r.resists.length) out.push(r.resists.length === 4 ? "Resists all magic" : `Resists ${words(r.resists)}`);
  return out;
}

/** The enemy to show: the tapped one while it stands, without hints else the first in the game's own order, with them a big one, its parts in the order of the tips, else the one with the most health. */
export function target(foes: readonly Foe[], tapped?: number, hints = true): Foe | undefined {
  const by = (f: Foe) => (BIG.has(f.id) ? 1e6 : 0) - (LAST.has(f.id) ? 5e5 : 0) + f.hp;
  const chosen = foes.find((f) => f.slot === tapped);
  if (chosen || !hints) return chosen ?? [...foes].sort((a, b) => a.slot - b.slot)[0];
  return [...foes].sort((a, b) => by(b) - by(a) || a.slot - b.slot)[0];
}

/** What a tech does to an enemy, by the power in the game's table: 0 nothing, less than 0 it heals. */
function harm(tech: Tech, foe: Foe): number {
  if (!tech.elements) return tech.power;
  const values = foe.elements.filter((_, i) => (tech.elements >> i) & 1);
  if (values.some((v) => v >= 0x80)) return -1;
  if (values.some((v) => v === 0)) return 0;
  return tech.power * Math.max(...values.map((v) => 4 / v));
}

export interface Advice {
  /** The best tech one hero can use now. */
  alone?: Tech;
  /** A stronger one for two or three together. */
  together?: Tech;
  /** The enemy is weak to something nobody here has or can pay for. */
  nobody?: boolean;
}

/** Only techs that are learned, that everybody standing can pay for, and that heal or provoke none of the enemies they reach. */
export function advise(techs: readonly Tech[], foe: Foe, foes: readonly Foe[], friends: readonly Friend[], known: Known): Advice {
  const reading = read(foe);
  const { weak } = reading;
  const use = toUse(reading);
  const single = foes.length > 1 && foes.some((f) => ONE_AT_A_TIME.has(f.id));
  const usable = techs
    .filter((t) => t.power > 0 && t.reach !== "friends" && knows(t, known))
    .filter((t) => t.by.every(({ hero, mp }) => friends.some((f) => f.id === hero && f.hp > 0 && f.mp >= mp)))
    .filter((t) => t.reach === "one" || (!single && foes.every((f) => harm(t, f) >= 0)))
    .map((tech) => ({ tech, hits: harm(tech, foe), named: use.some((e) => (tech.elements >> e) & 1) }))
    .filter((t) => t.hits > 0);
  const right = usable.filter((t) => t.named);
  /* only techs that use the elements the page names: powers of blows and of magic can't be compared well */
  const pool = (right.length ? right : usable).sort((a, b) => b.hits - a.hits || a.tech.id - b.tech.id);
  const alone = pool.find((t) => t.tech.by.length === 1);
  const joint = pool.find((t) => t.tech.by.length > 1 && t.hits > (alone?.hits ?? 0));
  return {
    ...(alone && { alone: alone.tech }),
    ...(joint && { together: joint.tech }),
    ...(weak.length > 0 && !right.length && { nobody: true }),
  };
}

/** Charm is the fifth tech Ayla learns. */
export const canCharm = (friends: readonly Friend[], known: Known) => friends.some((f) => f.id === AYLA && f.hp > 0) && (known.get(AYLA) ?? 0) >= 5;

/** What this page saw of the fight so far. */
export interface Seen {
  /** Every enemy that was there, also the beaten ones, by place. */
  met: readonly Pick<Foe, "slot" | "id">[];
  /** The last thing seen was no enemy left. Running away and losing end a fight too. */
  beaten: boolean;
}
export const nothingSeen: Seen = { met: [], beaten: false };
export function follow(seen: Seen, before: Battle | undefined, battle: Battle | undefined): Seen {
  if (!battle?.active) return seen;
  const old = before?.active ? seen.met : [];
  const met = [...old.filter((m) => !battle.foes.some((f) => f.slot === m.slot)), ...battle.foes.map(({ slot, id }) => ({ slot, id }))];
  return { met: met.sort((a, b) => a.slot - b.slot), beaten: met.length > 0 && !battle.foes.length };
}

/** Names on screen: two of a kind get letters, and keep them when one of them falls. */
export function label(foe: Foe, met: Seen["met"], names?: readonly string[]): { name: string; letter?: string } {
  const name = names?.[foe.id] || `Enemy ${foe.slot + 1}`;
  const same = met.filter((f) => f.id === foe.id);
  return same.length > 1 ? { name, letter: String.fromCharCode(65 + same.findIndex((f) => f.slot === foe.slot)) } : { name };
}
