import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** Bosses and people the player has not met. */
  ahead: boolean;
  /** The time without owning a watch. Never possible on a server: the mod does not send it there. */
  clock: boolean;
}
export const { useSettings, change } = createSettings<Settings>("terraria.settings", { ahead: false, clock: false });
