import type { TopicData } from "@mods/kit";
import { CHAPTERS } from "../data/chapters.ts";
import type { protocol } from "../protocol.ts";
import type { LevelFacts } from "./chapter-file.ts";
import { DARK, LIGHT, recordOf, type Place } from "./levels.ts";
import { isAPlus } from "./time.ts";

export type Progress = TopicData<typeof protocol, "progress">;
/** By record number: names, A+ times and warp zones from the player's own chapter files. */
export type Facts = ReadonlyMap<number, LevelFacts>;

const BANDAGE = 1;
const BEATEN = 2;
const WARP = 8;

export interface Pad extends Place {
  name?: string;
  beaten: boolean;
  best?: number;
  par?: number;
  /** Undefined: the A+ time or the best time is not known. */
  aPlus?: boolean;
  bandage: boolean;
  /** A warp zone was found in it. */
  warp: boolean;
  /** Hints only: it hides a warp zone that was not found yet. */
  hidden: boolean;
  /** A dark level opens with an A+ on its light one. Undefined: cannot be told. */
  open?: boolean;
}

type Records = ReadonlyMap<number, { flags: number; time?: number }>;
export const recordsOf = (progress: Progress): Records => new Map(progress.levels.map(([id, flags, time]) => [id, { flags, time }]));

export function padOf(place: Place, records: Records, facts: Facts | undefined, hints = false): Pad {
  const id = recordOf(place);
  const known = id === undefined ? undefined : facts?.get(id);
  const { flags = 0, time } = (id === undefined ? undefined : records.get(id)) ?? {};
  // In a warp zone a time alone is of a run that was lost, and 5 s is what the game writes when the zone is beaten.
  const zone = place.world >= 2;
  const best = zone && time === 5 ? undefined : time;
  const beaten = (flags & BEATEN) !== 0 || (!zone && best !== undefined);
  const warp = (flags & WARP) !== 0;
  const par = known?.par;
  const light = place.world === DARK ? padOf({ ...place, world: LIGHT }, records, facts) : undefined;
  return {
    ...place,
    name: known?.name,
    beaten,
    best,
    par,
    aPlus: beaten ? (best === undefined || par === undefined ? undefined : isAPlus(best, par)) : false,
    bandage: (flags & BANDAGE) !== 0,
    warp,
    hidden: hints && !warp && known?.warp !== undefined,
    open: !light || beaten ? true : light.aPlus,
  };
}

/** All pads of a chapter's light or dark world, or the three of a warp zone. */
export function padsOf(chapter: number, world: number, records: Records, facts: Facts | undefined, hints = false): Pad[] {
  const size = world >= 2 ? 3 : (CHAPTERS[chapter - 1]?.size ?? 0);
  return Array.from({ length: size }, (_, level) => padOf({ chapter, world, level }, records, facts, hints));
}

/** The warp zones of a chapter that the player has been to, as worlds 2 to 5. */
export function warpWorlds(chapter: number, records: Records, facts: Facts | undefined, here?: Place): number[] {
  const zones = CHAPTERS[chapter - 1]?.warpZones ?? 0;
  const entered = new Set<number>();
  for (const world of [LIGHT, DARK])
    for (const pad of padsOf(chapter, world, records, facts)) {
      const zone = facts?.get(recordOf(pad)!)?.warp;
      if (pad.warp && zone !== undefined) entered.add(zone + 1);
    }
  return Array.from({ length: zones }, (_, i) => i + 2).filter(
    (world) =>
      entered.has(world) || padsOf(chapter, world, records, facts).some((p) => p.beaten || p.bandage) || (here?.chapter === chapter && here.world === world),
  );
}

export interface Row {
  chapter: number;
  name: string;
  size: number;
  open: boolean;
  light: number;
  dark: number;
  /** Levels with an A+, of both worlds. Undefined without the A+ times. */
  aPlus?: number;
  bandages?: { got: number; all: number };
  /** Undefined: this chapter has none. */
  boss?: "beaten" | "open" | "shut";
  darkBoss?: boolean;
}

export function rowsOf(progress: Progress, facts: Facts | undefined): Row[] {
  const records = recordsOf(progress);
  return CHAPTERS.flatMap((c, i) => {
    const r = progress.chapters[i];
    if (!r) return [];
    const pads = [LIGHT, DARK].flatMap((world) => padsOf(c.number, world, records, facts));
    const timed = facts !== undefined && pads.every((p) => p.par !== undefined);
    return {
      chapter: c.number,
      name: c.name,
      size: c.size,
      open: (progress.open >> i) % 2 === 1,
      light: r.light,
      dark: r.dark,
      aPlus: timed ? pads.filter((p) => p.aPlus).length : undefined,
      bandages: c.bandages ? { got: r.bandages, all: c.bandages } : undefined,
      boss: c.bossNeeds === undefined ? undefined : r.flags & 4 ? "beaten" : r.light >= c.bossNeeds ? "open" : "shut",
      darkBoss: c.number === 6 ? (r.flags & 8) !== 0 : undefined,
    };
  });
}

/** All 417 things that make the game's 100%, rounded up as the game does, and 1% more for each glitch level: 106 at most. */
export function percent(progress: Progress): number {
  const done = progress.chapters.reduce(
    (sum, c, i) => sum + c.light + c.dark + c.bandages + c.warpLevels + (c.flags & 4 ? 1 : 0) + (i === 5 && c.flags & 8 ? 1 : 0),
    0,
  );
  return Math.ceil((done * 100) / 417) + progress.chapters.filter((c) => c.flags & 32).length;
}
export const bandages = (progress: Progress): number => progress.chapters.reduce((sum, c) => sum + c.bandages, 0);
