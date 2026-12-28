import { useEffect, useMemo, useState } from "react";
import { load, placeOf, remember, save } from "../logic/memory.ts";
import type { Chapter, Found } from "../protocol.ts";

/** Rooms of this chapter you have been in, this visit or before. `found` is of this chapter. */
export function useSeen(chapter: Chapter | undefined, found: Found | undefined, here: string | undefined): ReadonlySet<string> {
  const [memory] = useState(() => new Map<number, ReturnType<typeof load>>());
  const shelf = useMemo(() => {
    if (!found) return undefined;
    if (!memory.has(found.slot)) memory.set(found.slot, load(found.slot, localStorage));
    const next = remember(memory.get(found.slot), found);
    memory.set(found.slot, next);
    return next;
  }, [memory, found]);
  useEffect(() => {
    if (shelf && found) save(found.slot, shelf, localStorage);
  }, [shelf, found]);
  const place = chapter && placeOf({ chapter: chapter.id, side: chapter.side });
  return useMemo(() => new Set([...((place && shelf?.rooms[place]) || []), ...(here === undefined ? [] : [here])]), [shelf, place, here]);
}
