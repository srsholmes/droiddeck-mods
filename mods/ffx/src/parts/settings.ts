import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** Tell more than the game has shown. Off until asked for; the two below only count while it is on. */
  hints: boolean;
  /** When the page may tell an enemy's weakness and health. */
  weakness: "always" | "scan";
  /** Whether it may name what lies ahead in the story. */
  ahead: boolean;
}

export const { get, useSettings, change } = createSettings<Settings>("ffx.settings", { hints: false, weakness: "always", ahead: false }, (v) => ({
  hints: v.hints === true,
  ...(v.weakness === "scan" && { weakness: v.weakness }),
  ahead: v.ahead === true,
}));
