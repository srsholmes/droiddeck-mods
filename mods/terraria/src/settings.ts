import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** What the game has not told the player: the next boss with numbers and tips, upgrades, who would move in. On at first; the two below are not, and count only with it. */
  hints: boolean;
  /** Bosses and people the player has not met, by name. */
  ahead: boolean;
  /** The time without owning a watch. Never possible on a server: the mod does not send it there. */
  clock: boolean;
}
export const { useSettings, change } = createSettings<Settings>("terraria.settings", { hints: true, ahead: false, clock: false });
