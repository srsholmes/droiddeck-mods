import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** Tell more than the game has shown. Off until asked for; the two below only count while it is on. */
  hints: boolean;
  /** Always show an enemy's health, not only when the game does. */
  health: boolean;
  /** Say where the story goes next without being asked. */
  ahead: boolean;
}

export const { get, useSettings, change } = createSettings<Settings>("chrono-trigger.settings", { hints: false, health: false, ahead: false });
