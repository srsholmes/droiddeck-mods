import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** Show how long ago the player woke up, on the Ship screen. Off: some players do not want a clock. */
  clock: boolean;
}
export const { useSettings, change } = createSettings<Settings>("outer-wilds.settings", { clock: false });
