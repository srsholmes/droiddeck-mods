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

/** The one task shown under the map, by its id, for each save slot. */
export function usePin(slot: number | undefined): [pinned: string | undefined, pin: ((id: string | undefined) => void) | undefined] {
  const key = slot !== undefined && slot >= 1 && slot <= 4 ? `silksong.pin.${slot}` : undefined;
  const [all, set] = useState<Record<string, string | null>>({});
  if (!key) return [undefined, undefined];
  const pinned = key in all ? all[key] : readStored(key, (v) => (typeof v === "string" ? v : undefined));
  return [
    pinned ?? undefined,
    (id) => {
      writeStored(key, id ?? null);
      set({ ...all, [key]: id ?? null });
    },
  ];
}
