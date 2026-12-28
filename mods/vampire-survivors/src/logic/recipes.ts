import { type Gear, type Item, called } from "./gear.ts";

export interface Part {
  id: number;
  /** Level held; undefined when it is not held. */
  level?: number;
  /** The level it has to reach; undefined when holding it is enough. */
  needs?: number;
}

export interface Recipe {
  result: number;
  parts: Part[];
  state: "ready" | "open" | "blocked";
  /** Things still to do: one for each missing item and each missing level. */
  steps: number;
}

/** The game's own rule (LevelUpFactory.HasEvolutionRequirements): what must be held, and what must be at its last level. */
export function partsOf(g: Gear, result: Item): Part[] {
  const wanted = [...(result.from ?? []), ...(result.req ?? []), ...(result.max ?? [])];
  return [...new Set(wanted)].map((id) => {
    const item = g.items.get(id);
    const last = result.max?.includes(id) || item?.into === result.id;
    return { id, level: g.held.get(id), needs: last ? item?.levels : undefined };
  });
}

const toGo = (p: Part) => (p.level === undefined ? 1 : 0) + Math.max(0, (p.needs ?? 0) - Math.max(1, p.level ?? 1));
export const met = (p: Part) => p.level !== undefined && p.level >= (p.needs ?? 0);

/** Why a missing part will not come any more, or undefined. */
function outOfReach(g: Gear, p: Part): "banished" | "slot" | "absent" | undefined {
  if (p.level !== undefined) return undefined;
  if (g.banished.has(p.id)) return "banished";
  const item = g.items.get(p.id);
  // Things lying in the stage go beyond the slots, and a result takes the place of the weapon it comes from.
  const slotless = item?.found || (item?.evolved && item.from?.some((id) => g.held.has(id)));
  // Two weapons that become one free a slot, but only afterwards.
  if (!slotless && (item?.passive ? g.free.passive : g.free.weapon) === 0) return "slot";
  // Results and things lying in the stage never come from a level-up, so their absence there says nothing.
  if (g.offered && !g.offered.has(p.id) && item && !item.evolved && !item.found) return "absent";
  return undefined;
}

/** Whether this result may be listed: the game's hidden ones and those with a rule of their own are left alone. */
const listed = (g: Gear, item: Item) => item.evolved && !item.special && (!item.hidden || g.collected?.has(item.id));

export function recipe(g: Gear, result: Item): Recipe {
  const parts = partsOf(g, result);
  const steps = parts.reduce((sum, p) => sum + toGo(p), 0);
  const primed = g.primed ? g.primed.has(result.id) : true;
  let state: Recipe["state"] = "open";
  if (g.banished.has(result.id) || parts.some((p) => outOfReach(g, p))) state = "blocked";
  else if (!steps) state = primed ? "ready" : "blocked";
  return { result: result.id, parts, state, steps };
}

const ORDER = { ready: 0, open: 1, blocked: 2 };

/** The evolutions this build is on the way to: a weapon for it is held, and the result is not. Closest first. */
export function recipes(g: Gear): Recipe[] {
  const list: Recipe[] = [];
  for (const item of g.items.values()) {
    if (!listed(g, item) || g.held.has(item.id)) continue;
    const r = recipe(g, item);
    if (r.parts.some((p) => p.level !== undefined && !g.items.get(p.id)?.passive)) list.push(r);
  }
  return list.sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.steps - b.steps || a.result - b.result);
}

/** What is left to do, in a few words. */
export function todo(g: Gear, r: Recipe): string {
  if (r.state === "ready") return "Ready for a chest";
  const lost = r.parts.find((p) => outOfReach(g, p));
  if (lost) {
    const name = called(g, lost.id);
    return { slot: `No free slot for ${name}`, banished: `${name} is banished`, absent: `${name} is not offered in this run` }[outOfReach(g, lost)!];
  }
  if (r.state === "blocked") return "The game does not offer it in this run";
  const missing = r.parts.filter((p) => p.level === undefined).map((p) => called(g, p.id));
  if (missing.length) return `Needs ${missing.join(" and ")}`;
  const low = r.parts.filter((p) => !met(p)).sort((a, b) => toGo(b) - toGo(a))[0];
  if (!low) return "";
  const n = toGo(low);
  return `${called(g, low.id)}: ${n} ${n === 1 ? "level" : "levels"} to go`;
}
