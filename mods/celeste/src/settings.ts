import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** Also rooms you have not been in, and the names of sections ahead. */
  whole: boolean;
  /** The offer of a tip after many deaths in one room. */
  tips: boolean;
}
export const { useSettings, change } = createSettings<Settings>("celeste.settings", { whole: false, tips: true });
