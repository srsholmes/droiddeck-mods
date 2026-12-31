import { createSettings } from "@mods/kit/react";

/** hints: tell more than the game has shown so far. Off until asked for. */
export const { useSettings, change } = createSettings("ff12.settings", {
  hints: false,
});
