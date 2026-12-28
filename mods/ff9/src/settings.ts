import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** "all": game data and guide tips. "facts": game data only. */
  advice: "all" | "facts";
  /** "safe": nothing beyond where the player is. "all": tips may say how a fight ends. */
  story: "safe" | "all";
}

export const { useSettings, change } = createSettings<Settings>("ff9.settings", { advice: "all", story: "safe" }, (v) => ({
  advice: v.advice === "facts" ? "facts" : undefined,
  story: v.story === "all" ? "all" : undefined,
}));
