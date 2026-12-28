import { AREAS } from "../data/areas.ts";
import { GRUBS, SHARDS, VESSELS, type Thing } from "../data/things.ts";
import type { Finds, MapState } from "../protocol.ts";

export type Kind = "grub" | "shard" | "vessel";
export interface Missing extends Thing {
  kind: Kind;
}
export interface Amounts {
  grub: number;
  shard: number;
  vessel: number;
}
export interface AreaLeft extends Amounts {
  zone: string;
  missing: Missing[];
}

/** Everything not found yet. */
export function missing(finds: Finds): Missing[] {
  const left = (kind: Kind, all: readonly Thing[], found: readonly string[]) => all.filter((t) => !found.includes(t.id)).map((t) => ({ ...t, kind }));
  return [...left("grub", GRUBS, finds.grubs), ...left("shard", SHARDS, finds.shards), ...left("vessel", VESSELS, finds.vessels)];
}

const amounts = (list: readonly Missing[]): Amounts => {
  const count = (kind: Kind) => list.filter((t) => t.kind === kind).length;
  return { grub: count("grub"), shard: count("shard"), vessel: count("vessel") };
};

/** What the player has found, by area: this area first. zone "": bought or given, which have no area. */
export function foundByArea(finds: Finds, here: string | undefined): (Amounts & { zone: string })[] {
  const own = (kind: Kind, all: readonly Thing[], found: readonly string[]) => all.filter((t) => found.includes(t.id)).map((t) => ({ ...t, kind }));
  const got = [...own("grub", GRUBS, finds.grubs), ...own("shard", SHARDS, finds.shards), ...own("vessel", VESSELS, finds.vessels)];
  return [...Object.keys(AREAS), ""]
    .map((zone) => ({ zone, ...amounts(got.filter((t) => (t.zone ?? "") === zone)) }))
    .filter((a) => a.grub + a.shard + a.vessel > 0)
    .sort((a, b) => Number(b.zone === here) - Number(a.zone === here));
}

/** What is left in the areas the player has been to: this area first, then in the usual order. Finished areas are left out. */
export function leftByArea(finds: Finds, here: string | undefined): AreaLeft[] {
  const all = missing(finds);
  return Object.keys(AREAS)
    .filter((zone) => finds.visited.includes(zone))
    .map((zone) => {
      const own = all.filter((t) => t.zone === zone);
      return { zone, ...amounts(own), missing: own };
    })
    .filter((a) => a.missing.length > 0)
    .sort((a, b) => Number(b.zone === here) - Number(a.zone === here));
}

/** How many things wait in areas the player has not been to, without naming those areas. */
export function elsewhere(finds: Finds): number {
  return missing(finds).filter((t) => t.zone && !finds.visited.includes(t.zone)).length;
}

/** Bought or given ones, which have no area. */
export function fromPeople(finds: Finds): Missing[] {
  const seen = new Set<string>();
  // One line per seller, not one per piece.
  return missing(finds).filter((t) => !t.zone && !seen.has(`${t.kind} ${t.hint}`) && seen.add(`${t.kind} ${t.hint}`));
}

/** Missing things to mark on the map: only in rooms the player's own map already draws. */
export function spots(finds: Finds, map: MapState): { kind: Kind; x: number; y: number }[] {
  const drawn = new Set(map.rooms.map((r) => r.id));
  return missing(finds).flatMap((t) => {
    if (t.x === undefined || t.y === undefined || !drawn.has(t.id.split(":")[0]!)) return [];
    const nth = Number(t.id.split(":")[1] ?? 1) - 1;
    return [{ kind: t.kind, x: t.x + nth * 0.2 + (t.kind === "vessel" ? 0.2 : 0), y: t.y }];
  });
}
