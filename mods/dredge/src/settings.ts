import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** Draw the boat on the chart and follow it. Off: finding the way is part of the game for some. */
  boat: boolean;
}
export const { useSettings, change } = createSettings<Settings>("dredge.settings", { boat: true });
