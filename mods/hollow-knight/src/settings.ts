import { createPlaces, createSettings } from "@mods/kit/react";

export interface Settings {
  /** The game's own rule: show the player only with Wayward Compass equipped. */
  compassOnly: boolean;
  /** Everything the game has not told: what is missing and where, tips, completion. */
  hints: boolean;
}
export const { useSettings, change } = createSettings<Settings>("hollow-knight.settings", { compassOnly: false, hints: false });

/** What the game's own display and this page both show. health: masks and soul. */
export const places = createPlaces("hollow-knight.places", { health: ["both", "top", "bottom"], geo: ["both", "top", "bottom"] });
