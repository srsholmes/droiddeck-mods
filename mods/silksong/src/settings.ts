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

/** The one task shown under the map, by its id, for each save slot. Another game in the slot starts without it. */
export function usePin(save: Save | undefined): [pinned: string | undefined, pin: ((id: string | undefined) => void) | undefined] {
  const key = save && save.slot >= 1 && save.slot <= 4 ? `silksong.pin.${save.slot}` : undefined;
  const [now, set] = useState<{ load?: number; id?: string }>({});
  if (!save || !key) return [undefined, undefined];
  const kept = now.load === save.load ? undefined : readStored(key, isPin);
  return [
    now.load === save.load ? now.id : kept && sameGame(kept, save) ? kept.id : undefined,
    (id) => {
      writeStored(key, id === undefined ? null : { played: save.played, load: save.load, id });
      set({ load: save.load, id });
    },
  ];
}
