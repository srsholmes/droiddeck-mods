import type { Charms, Finds, Knight } from "../protocol.ts";

/** Price of each nail upgrade: Geo and pale ore. GENERAL KNOWLEDGE of the game, not read from this version. */
export const NAIL_PRICES = [
  { geo: 250, ore: 0 },
  { geo: 800, ore: 1 },
  { geo: 2000, ore: 2 },
  { geo: 4000, ore: 3 },
] as const;

/** Geo worth a warning when it lies with the shade. OPINION. */
const MUCH_GEO = 50;

export interface Tip {
  tone: "danger" | "calm";
  text: string;
}

/**
 * The one thing most worth saying now, or nothing. Only about people the player has met and things already carried.
 * Without hints only where the shade is.
 */
export function advice(knight: Knight | undefined, finds: Finds | undefined, charms: Charms | undefined, hints: boolean): Tip | undefined {
  if (!knight) return undefined;
  if (knight.shade) {
    const where = knight.shade.area ? ` in ${knight.shade.area}` : "";
    const carries = knight.shade.geo >= MUCH_GEO ? ` It holds ${knight.shade.geo} Geo.` : "";
    return { tone: "danger", text: `Your shade waits${where}.${carries}${hints ? " Dying first loses it." : ""}` };
  }
  if (!hints) return undefined;
  if (knight.resting && charms && charms.used < charms.slots && spareCharm(charms))
    return { tone: "calm", text: `${notches(charms.slots - charms.used)} free. Another charm fits.` };
  if (finds) {
    const price = NAIL_PRICES[finds.nail];
    if (finds.nailsmith && price && knight.geo >= price.geo && finds.ore >= price.ore) return { tone: "calm", text: "You can pay for the next nail upgrade." };
    if (finds.grubfather && finds.grubGifts > 0)
      return { tone: "calm", text: `The Grubfather has ${finds.grubGifts === 1 ? "a reward" : `${finds.grubGifts} rewards`} for you.` };
    if (finds.shardPieces === 3) return { tone: "calm", text: "One more mask shard makes a mask." };
    if (finds.vesselPieces === 2) return { tone: "calm", text: "One more vessel fragment makes a vessel." };
  }
  return undefined;
}

/** A charm that is not worn, can be worn and fits the free notches. */
export function spareCharm(charms: Charms): boolean {
  return charms.owned.some((c) => !c.broken && !c.half && !charms.equipped.includes(c.id) && c.cost <= charms.slots - charms.used);
}

const notches = (n: number) => (n === 1 ? "1 notch" : `${n} notches`);

/** What it would take to wear this charm. Overcharming is for the player to find out, so only hints tell of it. */
export function wearing(charms: Charms, id: number, hints: boolean): string {
  const charm = charms.owned.find((c) => c.id === id);
  if (!charm) return "";
  if (charm.broken) return "Broken. Have it repaired first.";
  if (charm.half) return "Only half a charm. It cannot be worn.";
  if (charms.equipped.includes(id)) return "You are wearing it.";
  const free = charms.slots - charms.used;
  if (charm.cost <= free) return "Fits now.";
  if (!hints) return `Needs ${charm.cost - free} more ${charm.cost - free === 1 ? "notch" : "notches"}.`;
  if (free > 0) return "Would overcharm you: double damage.";
  return `Take off ${notches(charm.cost - free)} first.`;
}
