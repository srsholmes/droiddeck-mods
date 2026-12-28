import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** "all": game data and guide tips. "facts": game data only. */
  advice: "all" | "facts";
  /** Says what to do in a fight: the best move, or what to steal first. Off: what to do is up to the player. */
  bestMove: boolean;
  /** "safe": nothing beyond where the player is. "all": tips may say how a fight ends. */
  story: "safe" | "all";
}

export const { useSettings, change } = createSettings<Settings>("ff9.settings", { bestMove: false, advice: "all", story: "safe" }, (v) => ({
  bestMove: v.bestMove === true ? true : undefined,
  advice: v.advice === "facts" ? "facts" : undefined,
  story: v.story === "all" ? "all" : undefined,
}));
