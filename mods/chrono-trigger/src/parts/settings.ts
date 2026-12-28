import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** Always show an enemy's health, not only when the game does. */
  health: boolean;
  /** Say where the story goes next without being asked. */
  ahead: boolean;
}

export const { useSettings, change } = createSettings<Settings>("chrono-trigger.settings", { health: false, ahead: false });
