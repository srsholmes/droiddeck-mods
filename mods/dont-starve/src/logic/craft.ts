import type { Item, Recipe } from "../protocol.ts";

/** How many of a thing the game would count for crafting: bag, backpack and open boxes, not what you wear. */
export function countOf(items: readonly Item[], id: string, withWorn = false): number {
  return items.reduce((sum, i) => (i.id === id && (withWorn || i.where !== "worn") ? sum + i.n : sum), 0);
}

export interface Missing {
  id: string;
  name?: string;
  short: number;
}

export interface Choice {
  recipe: Recipe;
  missing: Missing[];
}

export function missingFor(recipe: Recipe, items: readonly Item[]): Missing[] {
  return recipe.needs.flatMap((need) => {
    const short = need.n - countOf(items, need.id);
    return short > 0 ? [{ id: need.id, name: need.name, short }] : [];
  });
}

export interface Workbench {
  ready: Choice[];
  /** One kind of thing missing, fewest first. */
  nearly: Choice[];
  /** Two or more kinds missing. */
  later: Choice[];
}

export function workbench(recipes: readonly Recipe[], items: readonly Item[]): Workbench {
  const all = recipes.map((recipe) => ({ recipe, missing: missingFor(recipe, items) }));
  const total = (c: Choice) => c.missing.reduce((sum, m) => sum + m.short, 0);
  const fewest = (a: Choice, b: Choice) => a.missing.length - b.missing.length || total(a) - total(b);
  return {
    ready: all.filter((c) => c.missing.length === 0),
    nearly: all.filter((c) => c.missing.length === 1).sort(fewest),
    later: all.filter((c) => c.missing.length > 1).sort(fewest),
  };
}

/** Things that hold back the dark when you carry them, best first. A lantern or miner hat needs fuel, so an empty one does not count. */
const LIGHTS = ["minerhat", "lantern", "torch", "lighter"];

export interface Light {
  /** A light you have. */
  have?: Item;
  /** You are holding or wearing it. */
  inUse: boolean;
  /** Without one: what a torch or campfire still needs, whichever is closer. */
  make?: Choice;
}

export function lightCheck(items: readonly Item[], recipes: readonly Recipe[]): Light {
  const lights = items.filter((i) => LIGHTS.includes(i.id) && (i.uses ?? 1) > 0.01);
  const have = lights.find((i) => i.where === "worn") ?? lights.sort((a, b) => LIGHTS.indexOf(a.id) - LIGHTS.indexOf(b.id))[0];
  if (have) return { have, inUse: have.where === "worn" };
  const { ready, nearly, later } = workbench(
    recipes.filter((r) => r.id === "torch" || r.id === "campfire"),
    items,
  );
  return { inUse: false, make: [...ready, ...nearly, ...later][0] };
}
