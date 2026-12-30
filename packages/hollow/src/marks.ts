import { readStored, writeStored } from "@mods/kit";
import { useState } from "react";
import { sameGame, type From, type Save } from "./seen.ts";

export interface Mark {
  x: number;
  y: number;
}
interface Kept extends From {
  list: Mark[];
}
export const MOST_MARKS = 50;

/**
 * The mark a finger means: the nearest one within `reach`, in the units of the marks.
 * @param middle Where the middle of its picture is from the place it marks: a finger may aim at either.
 */
export function nearest(marks: readonly Mark[], x: number, y: number, reach: number, middle: Mark = { x: 0, y: 0 }): Mark | undefined {
  const far = (m: Mark) => Math.min(Math.hypot(m.x - x, m.y - y), Math.hypot(m.x + middle.x - x, m.y + middle.y - y));
  return marks.filter((m) => far(m) <= reach).sort((a, b) => far(a) - far(b))[0];
}

const check = (v: unknown): Kept | undefined => {
  const kept = v as Kept | null;
  const fine = typeof kept === "object" && typeof kept?.played === "number" && Array.isArray(kept.list);
  return fine ? { ...kept, list: kept.list.filter((m) => Number.isFinite(m?.x) && Number.isFinite(m?.y)) } : undefined;
};

/** The marks kept for this save. Those of another game that was in the slot before are put aside, once. */
export function marksOf(folder: string, save: Save): Mark[] {
  const key = `${folder}.marks.${save.slot}`;
  const kept = readStored(key, check);
  if (!kept) return [];
  if (sameGame(kept, save)) {
    // So that a new game is told from this one, also when no mark was left for a long time.
    if (save.load !== kept.load) writeStored(key, { ...kept, played: save.played, load: save.load });
    return kept.list;
  }
  if (kept.list.length > 0) writeStored(`${key}.old`, kept);
  writeStored(key, { played: save.played, load: save.load, list: [] });
  return [];
}

export interface Marks {
  list: readonly Mark[];
  /** Missing when the save slot is not known: then there is nothing to keep them with. */
  set?: (list: readonly Mark[]) => void;
}

/** The player's own marks on the page's map, for each save slot. They never go into the game. */
export function useMarks(folder: string, save: Save | undefined): Marks {
  const known = save && save.slot >= 1 && save.slot <= 4 ? save : undefined;
  const id = known && `${known.slot}:${known.load}`;
  const [now, change] = useState<{ id: string | undefined; list: readonly Mark[] }>({ id: undefined, list: [] });
  let { list } = now;
  if (now.id !== id) {
    list = known ? marksOf(folder, known) : [];
    change({ id, list });
  }
  if (!known) return { list: [] };
  return {
    list,
    set: (next) => {
      writeStored(`${folder}.marks.${known.slot}`, { played: known.played, load: known.load, list: next });
      change({ id, list: next });
    },
  };
}
