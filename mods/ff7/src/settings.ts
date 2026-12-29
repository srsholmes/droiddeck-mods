import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** Tell more than the game has shown: things to take, enemies' HP and weak points, what to cast. Off until asked for. */
  hints: boolean;
}

export const { useSettings, change } = createSettings<Settings>("ff7.settings", { hints: false });
