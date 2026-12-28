import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** What the game keeps to itself: berries still missing and their rooms, and the two below, which count only with it. */
  hints: boolean;
  /** Also rooms you have not been in, and the names of sections ahead. */
  whole: boolean;
  /** The offer of a tip after many deaths in one room. */
  tips: boolean;
}
export const { useSettings, change } = createSettings<Settings>("celeste.settings", { hints: false, whole: false, tips: true });
