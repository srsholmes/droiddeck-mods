import { DISHES, type Pot } from "../data/dishes.ts";
import type { DishInfo, Fetchable, Item } from "../protocol.ts";

export interface Ingredient {
  id: string;
  name?: string;
  image?: string;
  /** What it counts as. */
  cook: Record<string, number>;
  as: string;
  n: number;
  /** What it is worth on its own: hunger you give up by cooking it. */
  worth: number;
  /** Seconds left; cooking what rots first is better. */
  rots?: number;
}

export interface Meal {
  dish: DishInfo;
  parts: { item: Ingredient; n: number }[];
  /** One ingredient you do not have yet. */
  fetch?: Ingredient;
}

/** The dishes four ingredients can become: one, or several when the pot picks at random. */
export function resultOf(four: readonly Pick<Ingredient, "as" | "cook">[]): string[] {
  const tags = new Map<string, number>();
  const names = new Map<string, number>();
  for (const { as, cook } of four) {
    names.set(as, (names.get(as) ?? 0) + 1);
    for (const tag in cook) tags.set(tag, (tags.get(tag) ?? 0) + cook[tag]!);
  }
  const pot: Pot = {
    tag: (name) => tags.get(name) ?? 0,
    count: (id) => names.get(id) ?? 0,
    has: (id) => names.has(id) || names.has(`${id}_cooked`),
  };
  let top = -Infinity;
  let found: string[] = [];
  for (const id in DISHES) {
    const { priority, fits } = DISHES[id]!;
    if (priority < top || !fits(pot)) continue;
    if (priority > top) found = [];
    top = priority;
    found.push(id);
  }
  return found;
}

/** Everything you carry that goes into a pot, stacks of one kind added up. */
export function ingredients(items: readonly Item[]): Ingredient[] {
  const byId = new Map<string, Ingredient>();
  for (const i of items) {
    if (!i.cook || i.where === "worn") continue;
    const seen = byId.get(i.id);
    if (seen) {
      seen.n += i.n;
      seen.rots = Math.min(seen.rots ?? Infinity, i.rots ?? Infinity);
    } else
      byId.set(i.id, { id: i.id, name: i.name, image: i.image, cook: i.cook, as: i.cookAs ?? i.id, n: i.n, worth: Math.max(0, i.hunger ?? 0), rots: i.rots });
  }
  return [...byId.values()];
}

/** Calls `visit` with every way to take `size` things, using no more of a kind than there are. */
function choose(from: readonly Ingredient[], size: number, visit: (taken: Ingredient[]) => void) {
  const taken: Ingredient[] = [];
  const step = (start: number) => {
    if (taken.length === size) return visit(taken);
    for (let i = start; i < from.length; i++) {
      const item = from[i]!;
      let used = 0;
      for (let k = taken.length - 1; k >= 0 && taken[k] === item; k--) used++;
      if (used >= item.n) continue;
      taken.push(item);
      step(i);
      taken.pop();
    }
  };
  step(0);
}

const DAY = 480;
const rotsSoon = (i: { rots?: number }) => (i.rots ?? Infinity) < 2 * DAY;
/** Changes only when `whatToCook` could answer differently, not with every second of rotting. */
export const cookingKey = (items: readonly Item[]) =>
  JSON.stringify(items.filter((i) => i.cook && i.where !== "worn").map((i) => [i.id, i.name, i.image, i.n, i.hunger, i.cookAs, i.cook, rotsSoon(i)]));
/** Lower is better: hunger given up, with a bonus for using what rots within two days. */
const cost = (four: readonly Ingredient[]) => four.reduce((sum, i) => sum + i.worth - (rotsSoon(i) ? 4 : 0), 0);
/** Our order of dishes, an opinion: filling first, healing counts half, sanity a quarter. */
const value = (d: DishInfo) => (d.hunger ?? 0) + (d.health ?? 0) / 2 + (d.sanity ?? 0) / 4;

const group = (four: readonly Ingredient[]) => {
  const parts: Meal["parts"] = [];
  for (const item of four) {
    const last = parts.find((p) => p.item === item);
    if (last) last.n++;
    else parts.push({ item, n: 1 });
  }
  return parts;
};

export interface Cooking {
  /** Certain results from what you carry, best first; for each dish the cheapest four. */
  now: Meal[];
  /** Better dishes that need one more common thing. */
  oneMore: Meal[];
}

export function whatToCook(items: readonly Item[], dishes: readonly DishInfo[], fetch: readonly Fetchable[]): Cooking {
  const info = new Map(dishes.map((d) => [d.id, d]));
  const have = ingredients(items);
  const best = (size: number, extra?: Ingredient) => {
    const found = new Map<string, { four: Ingredient[]; cost: number }>();
    choose(have, size, (taken) => {
      const four = extra ? [...taken, extra] : taken;
      const result = resultOf(four);
      if (result.length !== 1 || !info.has(result[0]!) || value(info.get(result[0]!)!) <= 0) return;
      const price = cost(four);
      const seen = found.get(result[0]!);
      if (!seen || price < seen.cost) found.set(result[0]!, { four: [...four], cost: price });
    });
    return [...found].map(([id, { four }]): Meal => ({ dish: info.get(id)!, parts: group(four.filter((i) => i !== extra)), fetch: extra }));
  };
  const byValue = (a: Meal, b: Meal) => value(b.dish) - value(a.dish);
  const now = best(4).sort(byValue);
  const possible = new Set(now.map((m) => m.dish.id));
  const floor = now[0] ? value(now[0].dish) : 0;
  const more = new Map<string, Meal>();
  for (const f of fetch) {
    if (have.some((i) => i.id === f.id)) continue;
    for (const meal of best(3, { ...f, as: f.id, n: 1, worth: 0 }))
      if (!possible.has(meal.dish.id) && value(meal.dish) > floor && !more.has(meal.dish.id)) more.set(meal.dish.id, meal);
  }
  return { now, oneMore: [...more.values()].sort(byValue) };
}
