import { AMMO_INFO } from "../data/ammo.ts";
import { AMMO, type Ammo } from "../protocol.ts";

type Stock = Partial<Record<Ammo, number>>;

/** A gun is nearly dry when magazine and reserve together are a quarter of one magazine or less. */
export function isLow(type: Ammo, clip: number | undefined, reserve: number | undefined): boolean {
  if (reserve === undefined) return false;
  const size = AMMO_INFO[type].clip;
  return size !== undefined && size > 1 ? (clip ?? 0) + reserve <= size / 4 : (clip ?? 0) + reserve === 0;
}

/**
 * Our own tip, not game data: what to change to when the gun in hand runs dry. The fullest other gun wins.
 * Which guns you own cannot be read, so it speaks of ammo, not of guns.
 */
export function advice(hand: { type?: Ammo; clip?: number; stock: Stock }): string | null {
  const { type, clip, stock } = hand;
  if (!type || !isLow(type, clip, stock[type])) return null;
  const best = AMMO.filter((a) => a !== type && AMMO_INFO[a].weapon && a !== "Grenade")
    .map((a) => ({ a, share: (stock[a] ?? 0) / AMMO_INFO[a].max }))
    .sort((x, y) => y.share - x.share)[0];
  const empty = (clip ?? 0) + (stock[type] ?? 0) === 0;
  const start = empty ? "Empty." : "Nearly dry.";
  return best && best.share > 0 ? `${start} Most ammo left: ${AMMO_INFO[best.a].name.toLowerCase()}.` : `${start} Nothing else left either.`;
}
