import type { Player } from "../protocol.ts";

export type HeartKind = "red" | "spirit" | "blue" | "black" | "fire" | "ice";
export interface Heart {
  kind: HeartKind;
  /** Halves in it: 0 is an empty place. */
  halves: 0 | 1 | 2;
  /** Only half a heart fits here. */
  small?: true;
}

function row(kind: HeartKind, now: number, most: number): Heart[] {
  return Array.from({ length: Math.ceil(most / 2) }, (_, i) => {
    const heart: Heart = { kind, halves: Math.max(0, Math.min(2, now - i * 2)) as Heart["halves"] };
    if (i * 2 + 1 === most) heart.small = true;
    return heart;
  });
}

/** In the order the game draws them. Those without a maximum are gone once lost, so they have no empty places. */
export const hearts = (p: Player): Heart[] => [
  ...row("red", p.red, Math.max(p.red, p.redMax)),
  ...row("spirit", p.spirit ?? 0, Math.max(p.spirit ?? 0, p.spiritMax ?? 0)),
  ...(["blue", "black", "fire", "ice"] as const).flatMap((kind) => row(kind, p[kind] ?? 0, p[kind] ?? 0)),
];

/** One heart or less: the game's own warning starts here. */
export function nearDeath(p: Player): boolean {
  const left = p.red + (p.spirit ?? 0) + (p.blue ?? 0) + (p.black ?? 0) + (p.fire ?? 0) + (p.ice ?? 0);
  return left > 0 && left <= 2; // none left: out of the fight, and no news any more
}
