export interface Kind {
  id: string;
  n: number;
  in: boolean;
}
export interface Weapon<K extends Kind = Kind> {
  ammo: K[];
}

/** The story's first level. Who is there has begun anew, so what an earlier game had found is forgotten. */
const OPENING = "1-Welcome";

/** All kinds of ammunition the player has had by now, from what was stored and `weapons`. The same array when nothing changed. */
export function knownNow(stored: readonly string[], weapons: readonly Weapon[], level: string | undefined): readonly string[] {
  const before = level === OPENING ? [] : stored;
  const carried = weapons.flatMap((w) => w.ammo.filter((a) => a.n > 0 || a.in).map((a) => a.id));
  const known = [...new Set([...before, ...carried])];
  return known.length === stored.length && known.every((id) => stored.includes(id)) ? stored : known;
}
/** The kinds that may be shown. The others the player has not found yet, and must not learn of here. */
export const found = <K extends Kind>({ ammo }: Weapon<K>, known: readonly string[]): K[] => ammo.filter((a) => a.n > 0 || a.in || known.includes(a.id));
