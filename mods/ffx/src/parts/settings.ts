import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** When the page may tell an enemy's weakness and health. */
  weakness: "always" | "scan";
  /** Whether it may name what lies ahead in the story. */
  ahead: boolean;
}

export const { useSettings, change } = createSettings<Settings>("ffx.settings", { weakness: "always", ahead: false }, (v) => ({
  ...(v.weakness === "scan" && { weakness: v.weakness }),
  ahead: v.ahead === true,
}));
