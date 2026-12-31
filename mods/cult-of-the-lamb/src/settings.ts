import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** Turn to the Crusade screen when a crusade starts, and back when it ends. */
  follow: boolean;
}
export const { useSettings, change } = createSettings<Settings>("cult-of-the-lamb.settings", { follow: true });
