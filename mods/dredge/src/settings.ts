import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** Draw the boat on the chart and follow it. Off: finding the way is part of the game for some. */
  boat: boolean;
  /** Also pick out the caught fish that live where the boat is now. The game leaves that to the player. */
  hints: boolean;
}
export const { useSettings, change } = createSettings<Settings>("dredge.settings", { boat: true, hints: false });
