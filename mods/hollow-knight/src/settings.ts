import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** The game's own rule: show the player only with Wayward Compass equipped. */
  compassOnly: boolean;
  /** Name the places of missing things and mark them on the map. */
  hints: boolean;
}
export const { useSettings, change } = createSettings<Settings>("hollow-knight.settings", { compassOnly: false, hints: false });
