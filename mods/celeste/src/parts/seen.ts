import { useEffect, useMemo, useRef, useState } from "react";
import { explore, load, placeOf, remember, save } from "../logic/memory.ts";
import type { Chapter, Found, Now } from "../protocol.ts";

export interface Seen {
  /** Rooms of this chapter you have been in, this visit or before. */
  rooms: ReadonlySet<string>;
  /** What you saw of the large ones: src/logic/fog.ts. */
  parts: Record<string, string>;
}
const NOTHING = {};

/** What you have seen of this chapter. `found` and `now` are of this chapter. */
export function useSeen(chapter: Chapter | undefined, found: Found | undefined, now: Now | undefined): Seen {
  const [memory] = useState(() => new Map<number, ReturnType<typeof load>>());
  // A new list can be of another save, and the place that is still there from before it then is too.
  const last = useRef<{ found?: Found | undefined; now?: Now | undefined; old?: Now | undefined }>({});
  const shelf = useMemo(() => {
    if (last.current.found !== found) last.current.old = last.current.now === now ? now : undefined;
    Object.assign(last.current, { found, now });
    if (!found || !chapter) return undefined;
    if (!memory.has(found.slot)) memory.set(found.slot, load(found.slot, localStorage));
    const before = memory.get(found.slot);
    const next = explore(remember(before, found), chapter, found, now === last.current.old ? undefined : now);
    memory.set(found.slot, next);
    return next;
  }, [memory, chapter, found, now]);
  const place = chapter && placeOf({ chapter: chapter.id, side: chapter.side });
  const parts = (place && shelf?.parts[place]) || NOTHING;
  // Not at every step you take: only when there is something new to keep.
  useEffect(() => {
    if (shelf && found) save(found.slot, shelf, localStorage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found, parts]);
  const here = now?.room;
  const names = place && shelf?.rooms[place]?.join();
  const rooms = useMemo(() => new Set([...(names ? names.split(",") : []), ...(here === undefined ? [] : [here])]), [names, here]);
  return useMemo(() => ({ rooms, parts }), [rooms, parts]);
}
