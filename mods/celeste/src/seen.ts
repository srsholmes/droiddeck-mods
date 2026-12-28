import { useEffect, useMemo, useState } from "react";
import { load, remember, save } from "./logic/memory.ts";
import type { Chapter, Found } from "./protocol.ts";

/** Rooms of this chapter you have been in, this visit or before. */
export function useSeen(chapter: Chapter | undefined, found: Found | undefined, here: string | undefined): ReadonlySet<string> {
  const [memory] = useState(() => new Map<number, ReturnType<typeof load>>());
  const place = chapter && `${chapter.id}/${chapter.side}`;
  const shelf = useMemo(() => {
    if (!place || !found) return undefined;
    if (!memory.has(found.slot)) memory.set(found.slot, load(found.slot, localStorage));
    const next = remember(memory.get(found.slot), place, found);
    memory.set(found.slot, next);
    return next;
  }, [memory, place, found]);
  useEffect(() => {
    if (shelf && found) save(found.slot, shelf, localStorage);
  }, [shelf, found]);
  return useMemo(() => new Set([...((place && shelf?.rooms[place]) || []), ...(here === undefined ? [] : [here])]), [shelf, place, here]);
}
