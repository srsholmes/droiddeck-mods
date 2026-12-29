import type { Gear, Member } from "../protocol.ts";

export interface Lesson {
  item: Gear;
  /** Missing when the item teaches this person nothing. */
  ability?: Gear["teaches"][number];
  /** Ability points still needed; 0 when everything on the item is learned. */
  left: number;
}

const left = (a: Gear["teaches"][number]) => (a.known ? 0 : Math.max(0, a.max - a.ap));

/** Everything the worn gear still teaches, closest first. */
export function learning(member: Member): Lesson[] {
  const seen = new Set<string>();
  return member.gear
    .flatMap((item) => item.teaches.filter((a) => !a.known).map((ability) => ({ item, ability, left: left(ability) })))
    .sort((a, b) => a.left - b.left)
    .filter((l) => !seen.has(l.ability.name) && seen.add(l.ability.name));
}

/** Worn pieces with nothing more to give: they can be swapped without losing an ability. */
export function finished(member: Member): Lesson[] {
  return member.gear.filter((g) => g.teaches.every((a) => a.known)).map((item) => ({ item, ...(item.teaches[0] && { ability: item.teaches[0] }), left: 0 }));
}
