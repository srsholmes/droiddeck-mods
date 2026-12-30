import { sameGame, type From, type Save } from "@mods/hollow/seen";
import { readStored, writeStored } from "@mods/kit";
import { createPlaces, createSettings } from "@mods/kit/react";
import { useState } from "react";

export interface Settings {
  /** The game's own rule: show the player only with the Compass equipped. */
  compassOnly: boolean;
}
export const { useSettings, change } = createSettings<Settings>("silksong.settings", { compassOnly: false });

/** What the game's own display and this page both show. health: masks and silk. money: rosaries and shell shards. */
export const places = createPlaces("silksong.places", { health: ["both", "top", "bottom"], money: ["both", "top", "bottom"] });

interface Pin extends From {
  id: string;
}
const isPin = (v: unknown): Pin | undefined => (typeof (v as Pin)?.id === "string" && typeof (v as Pin).played === "number" ? (v as Pin) : undefined);

/** The task pinned in this save. One from another game that was in the slot before is forgotten, for good: later the two look alike. */
export function pinOf(key: string, save: Save): string | undefined {
  const kept = readStored(key, isPin);
  if (!kept) return undefined;
  const id = sameGame(kept, save) ? kept.id : undefined;
  if (kept.load !== save.load) keep(key, save, id);
  return id;
}
const keep = (key: string, save: Save, id: string | undefined) => writeStored(key, id === undefined ? null : { played: save.played, load: save.load, id });

/** The one task shown under the map, by its id, for each save slot. Another game in the slot starts without it. */
export function usePin(save: Save | undefined): [pinned: string | undefined, pin: ((id: string | undefined) => void) | undefined] {
  const known = save && save.slot >= 1 && save.slot <= 4 ? save : undefined;
  const key = `silksong.pin.${known?.slot}`;
  const of = known && `${known.slot}:${known.load}`;
  const [now, set] = useState<{ of?: string; id?: string }>({});
  let { id } = now;
  if (now.of !== of) {
    id = known && pinOf(key, known);
    set({ of, id });
  }
  if (!known) return [undefined, undefined];
  return [
    id,
    (next) => {
      keep(key, known, next);
      set({ of, id: next });
    },
  ];
}
