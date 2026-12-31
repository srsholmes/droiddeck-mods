export interface Kind {
  id: string;
  n: number;
  on: boolean;
}
export interface Weapon<K extends Kind = Kind> {
  id: string;
  slot: number;
  ammo: K[];
}

/** The story's first level. Who is there has begun anew, so what an earlier game had found is forgotten. */
const OPENING = "Prelude-2";

/** All kinds of ammunition the player has had by now, with those of `weapons`. The same array when there is nothing new. */
export function learn(known: readonly string[], weapons: readonly Weapon[]): readonly string[] {
  const fresh = weapons.flatMap((w) => w.ammo.filter((a) => a.n > 0 || a.on).map((a) => a.id)).filter((id) => !known.includes(id));
  return fresh.length ? [...known, ...new Set(fresh)] : known;
}
/** What is known now, from what was stored. The same array when nothing changed. */
export const knownNow = (stored: readonly string[], weapons: readonly Weapon[], level: string | undefined): readonly string[] => {
  const known = learn(level === OPENING ? [] : stored, weapons);
  return known.length === stored.length && known.every((id) => stored.includes(id)) ? stored : known;
};
/** The kinds that may be named. The others the player has not found yet: only how many there are, and that only as a hint. */
export function kindsOf<K extends Kind>(weapon: Weapon<K>, known: readonly string[]): { ammo: K[]; unseen: number } {
  const ammo = weapon.ammo.filter((a) => a.n > 0 || a.on || known.includes(a.id));
  return { ammo, unseen: weapon.ammo.length - ammo.length };
}
/** As in the game's own wheel. */
export const inOrder = <W extends Weapon>(weapons: readonly W[]): W[] => [...weapons].sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id));
/** How many rounds are in the weapon. Undefined when it takes only one kind: a drill's tank holds all its fuel, and the count beside it says so. */
export const inside = (weapon: Weapon & { loaded?: number | undefined }): number | undefined => (weapon.ammo.length === 1 ? undefined : weapon.loaded);
/** It is the kind in the weapon, out of several. With only one there is nothing to choose, and the drill lets go of its fuel for the length of a blow. */
export const chosen = (weapon: Weapon, kind: Kind): boolean => kind.on && weapon.ammo.length > 1;
/** All rounds for a weapon, those in it among them, as the game counts them. Undefined when it needs none. */
export const rounds = (weapon: Weapon): number | undefined => (weapon.ammo.length ? weapon.ammo.reduce((sum, a) => sum + a.n, 0) : undefined);
