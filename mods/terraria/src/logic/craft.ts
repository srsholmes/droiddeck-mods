import type { Bag, Makeable } from "../protocol.ts";

/** Why making this would be a step up from what the player carries or wears. Missing: it is not one. */
export function upgrade(item: Makeable, best: Bag["best"] | undefined): string | undefined {
  if (!best) return undefined;
  if (item.place && item.defense && item.defense > best[item.place]) return `defence ${best[item.place]} → ${item.defense}`;
  if (item.pick && item.pick > best.pick) return `pickaxe ${best.pick}% → ${item.pick}%`;
  if (item.axe && item.axe > best.axe && !item.pick) return `axe ${best.axe}% → ${item.axe}%`;
  if (item.hammer && item.hammer > best.hammer) return `hammer ${best.hammer}% → ${item.hammer}%`;
  return undefined;
}

export interface Group {
  title: string;
  items: { item: Makeable; why?: string }[];
}
const GROUPS: [string, readonly string[]][] = [
  ["Weapons and tools", ["weapon", "tool", "ammo"]],
  ["Armour and accessories", ["armor", "accessory"]],
  ["Potions", ["heal", "mana", "potion"]],
  ["Materials", ["other"]],
  ["Building", ["block"]],
];

/** By what it is for. With `best`, what the player has now, real upgrades come first. */
export function groupCraft(items: readonly Makeable[], best: Bag["best"] | undefined): Group[] {
  const better: Group = { title: "Better than yours", items: [] };
  const rest: Makeable[] = [];
  for (const item of items) {
    const why = upgrade(item, best);
    if (why) better.items.push({ item, why });
    else rest.push(item);
  }
  const groups = GROUPS.map(([title, kinds]) => ({ title, items: rest.filter((i) => kinds.includes(i.k)).map((item) => ({ item })) }));
  const known = new Set(GROUPS.flatMap(([, kinds]) => kinds));
  groups[3]!.items.push(...rest.filter((i) => !known.has(i.k)).map((item) => ({ item })));
  return [better, ...groups].filter((g) => g.items.length);
}
