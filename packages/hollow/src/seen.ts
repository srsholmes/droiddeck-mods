import { readStored, writeStored } from "@mods/kit";
import { useEffect, useRef, useState } from "react";
import type { Loaded } from "./news.ts";

export interface Save {
  /** 1 to 4. */
  slot: number;
  load: number;
  /** Minutes, when it was opened. */
  played: number;
}
/** Which opened game something was kept in. `load` is missing in what was kept by a version without it. */
export interface From {
  played: number;
  load?: number;
}
export interface Kept extends From {
  topics: Record<string, string[]>;
}

/** A game played for fewer minutes than this may be a new one in its slot. */
const YOUNG = 10;

/**
 * Whether what was kept belongs to this game, and not to an earlier one in its slot. Minutes are those when a game was opened, so all
 * that is kept in the first sitting of a game says 0, however long that was.
 */
export const sameGame = (kept: From, now: From) =>
  (kept.load !== undefined && kept.load === now.load) || !(now.played < 1 || (now.played < YOUNG && now.played < kept.played));

/** What was kept for the slot, or an empty start when it belongs to another game. */
export const forSave = (kept: Kept | undefined, save: Save): Kept => ({
  topics: kept && sameGame(kept, save) ? kept.topics : {},
  played: save.played,
  load: save.load,
});

/** What the player has not looked at yet. A list nobody kept before counts as looked at: after an update not everything is new. */
export const unseen = (kept: Kept, topic: string, ids: readonly string[]): string[] => {
  const old = kept.topics[topic];
  return old ? ids.filter((id) => !old.includes(id)) : [];
};

/** The same, with these ids looked at. Undefined when nothing changes. */
export function looked(kept: Kept, topic: string, ids: readonly string[]): Kept | undefined {
  const old = kept.topics[topic];
  const add = ids.filter((id) => !old?.includes(id));
  return old && add.length === 0 ? undefined : { ...kept, topics: { ...kept.topics, [topic]: [...(old ?? []), ...add] } };
}

const check = (v: unknown): Kept | undefined => {
  const kept = v as Kept | null;
  const fine = typeof kept === "object" && typeof kept?.played === "number" && typeof kept.topics === "object" && kept.topics !== null;
  return fine && Object.values(kept.topics).every(Array.isArray) ? kept : undefined;
};

export interface Seen {
  /** Tabs with something new in them. */
  tabs: ReadonlySet<string>;
  /** What was new when the open tab was opened, or came since: marked until the player leaves it. */
  inside: ReadonlySet<string>;
}
const none: ReadonlySet<string> = new Set();

/**
 * Remembers per save slot what the player has looked at, by opening the tab it is on. Without a known slot nothing is new and nothing is kept.
 * @param folder The mod's folder: the start of the storage key.
 * @param lists For each tab, the ids that can be new, and which save they belong to. Undefined while it is not known.
 */
export function useSeen(folder: string, save: Save | undefined, lists: Record<string, (Loaded & { ids: readonly string[] }) | undefined>, open: string): Seen {
  const known = save && save.slot >= 1 && save.slot <= 4 ? save : undefined;
  const kept = useRef<Kept>(undefined);
  const [seen, show] = useState<Seen>({ tabs: none, inside: none });
  const inside = useRef(new Set<string>());
  const key = known && `${folder}.seen.${known.slot}`;

  useEffect(() => {
    kept.current = known && forSave(readStored(key!, check), known);
    inside.current = new Set();
  }, [key, known?.load]);
  useEffect(() => void (inside.current = new Set()), [open]);

  const text = JSON.stringify(lists);
  useEffect(() => {
    if (!known || !kept.current) return show({ tabs: none, inside: none });
    const tabs = new Set<string>();
    for (const [tab, list] of Object.entries(lists)) {
      if (!list || list.load !== known.load) continue;
      const fresh = unseen(kept.current, tab, list.ids);
      if (fresh.length && tab !== open) tabs.add(tab);
      if (tab !== open && kept.current.topics[tab]) continue;
      for (const id of fresh) inside.current.add(id);
      const next = looked(kept.current, tab, list.ids);
      if (next) writeStored(key!, (kept.current = next));
    }
    show({ tabs, inside: new Set(inside.current) });
  }, [key, known?.load, text, open]);
  return seen;
}
