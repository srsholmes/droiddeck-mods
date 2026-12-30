import { chapterOf } from "../data/chapters.ts";

export const LIGHT = 0;
export const DARK = 1;
export const BOSS = 99;
export interface Place {
  chapter: number;
  /** 0 light, 1 dark, 2 to 5 the warp zones, 6 the glitch level. */
  world: number;
  /** From 0; 99 is the boss. */
  level: number;
}

const FIRST = [0, 52, 104, 156, 208, 260, 270];

/** The number under which the game keeps a level's time and flags. Undefined for bosses and glitch levels, which have none. */
export function recordOf({ chapter, world, level }: Place): number | undefined {
  const facts = chapterOf(chapter);
  if (!facts || level < 0) return undefined;
  const first = FIRST[chapter - 1]!;
  if (world === LIGHT || world === DARK) return level < facts.size ? first + world * facts.size + level : undefined;
  if (world < 2 || world >= 2 + facts.warpZones || level > 2) return undefined;
  if (chapter === 5 && world === 3) return 310 + level; // the game keeps this one zone apart
  return first + 40 + (world - 2) * 3 + level;
}

/** "3-12", "3-12X" in the dark world, "3 Boss", "3 Zone 2-1" for the first level of its second warp zone. */
export function numberOf({ chapter, world, level }: Place): string {
  if (level === BOSS) return `${chapter} Boss`;
  if (world === 6) return `${chapter} Glitch`;
  return world >= 2 ? `${chapter} Zone ${world - 1}-${level + 1}` : `${chapter}-${level + 1}${world === DARK ? "X" : ""}`;
}

export const samePlace = (a: Place | undefined, b: Place | undefined): boolean =>
  a !== undefined && b !== undefined && a.chapter === b.chapter && a.world === b.world && a.level === b.level;
