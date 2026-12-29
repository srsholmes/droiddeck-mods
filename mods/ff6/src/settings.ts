import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** Tell more than the game has shown: chests, exits, last chances, enemies' HP and weaknesses, what to do. Off until asked for. */
  hints: boolean;
}

export const { get, useSettings, change } = createSettings<Settings>("ff6.settings", { hints: false });
