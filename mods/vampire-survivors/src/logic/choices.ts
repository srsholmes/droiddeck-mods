import { type Card, type Gear, called } from "./gear.ts";
import { met, partsOf, type Recipe, recipe } from "./recipes.ts";

export interface Choice {
  card: Card;
  /** Level after taking it; undefined for a new one. */
  next?: { from: number; to: number; last: boolean };
  /** Where it leads, from the game's own table. */
  leads?: string;
  /** Our opinion: this one brings an evolution clearly closer than the others. */
  best: boolean;
}

/** The recipes one item is part of, best first. Blocked ones do not count. */
function uses(g: Gear, id: number): Recipe[] {
  const list: Recipe[] = [];
  for (const item of g.items.values()) {
    if (!item.evolved || item.special || g.held.has(item.id) || (item.hidden && !g.collected?.has(item.id))) continue;
    if (partsOf(g, item).some((p) => p.id === id)) list.push(recipe(g, item));
  }
  return list.filter((r) => r.state !== "blocked").sort((a, b) => a.steps - b.steps);
}

/** What taking it would do: words, and how much it helps. */
function weigh(g: Gear, id: number): { leads?: string; score: number } {
  const level = g.held.get(id);
  const after: Gear = { ...g, held: new Map(g.held).set(id, (level ?? 0) + 1), primed: undefined };
  const before = uses(g, id);
  let best: { leads?: string; score: number } = { score: 0 };
  for (const r of before) {
    const result = g.items.get(r.result)!;
    const others = r.parts.filter((p) => p.id !== id);
    const missing = others.filter((p) => p.level === undefined);
    const now = partsOf(after, result);
    const mine = now.find((p) => p.id === id)!;
    const name = called(g, r.result);
    let option: { leads: string; score: number };
    if (r.steps && now.every(met)) option = { leads: `Makes ${name} ready`, score: 100 };
    else if (level === undefined && !missing.length && others.length)
      option = { leads: `Goes with your ${called(g, others[0]!.id)}: ${name}`, score: 60 + Math.max(...others.map((p) => p.level ?? 0)) };
    else if (level === undefined && !others.length) option = { leads: `${name}: needs only its own last level`, score: 0 };
    else if (level === undefined) option = { leads: `For ${name} it needs ${missing.map((p) => called(g, p.id)).join(" and ")}`, score: 0 };
    else if (!met(mine))
      option = missing.length
        ? { leads: `${name} also needs ${missing.map((p) => called(g, p.id)).join(" and ")}`, score: 10 + mine.level! }
        : { leads: `Toward ${name}: ${mine.needs! - mine.level!} more after this`, score: 40 + mine.level! };
    else continue;
    if (!best.leads || option.score > best.score) best = option;
  }
  return best;
}

const HELPS = 40;

/** Without `hints` the cards say only what they are: no word on where they lead and no pick. */
export function choices(g: Gear, cards: Card[], hints: boolean): Choice[] {
  const weighed = cards.map((card) => (hints && card.kind === "gear" ? weigh(g, card.id) : { score: 0 }));
  const top = Math.max(0, ...weighed.map((w) => w.score));
  const single = top >= HELPS && weighed.filter((w) => w.score === top).length === 1;
  return cards.map((card, i) => {
    const w = weighed[i]!;
    const level = card.kind === "gear" ? g.held.get(card.id) : undefined;
    const item = card.kind === "gear" ? g.items.get(card.id) : undefined;
    return {
      card,
      next: level === undefined ? undefined : { from: level, to: level + 1, last: level + 1 === item?.levels },
      leads: w.leads && w.leads[0]!.toUpperCase() + w.leads.slice(1),
      best: single && w.score === top,
    };
  });
}
