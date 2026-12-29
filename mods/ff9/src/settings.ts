import { createSettings } from "@mods/kit/react";

export interface Settings {
  /** Tell more than the game has shown. Off until asked for; the others only count while it is on. */
  hints: boolean;
  /** "all": game data and guide tips. "facts": game data only. */
  advice: "all" | "facts";
  /** Says what to do in a fight: the best move, or what to steal first. Off: what to do is up to the player. */
  bestMove: boolean;
  /** "safe": nothing beyond where the player is. "all": tips may say how a fight ends. */
  story: "safe" | "all";
}

export const { get, useSettings, change } = createSettings<Settings>("ff9.settings", { hints: false, bestMove: false, advice: "all", story: "safe" }, (v) => ({
  hints: v.hints === true ? true : undefined,
  bestMove: v.bestMove === true ? true : undefined,
  advice: v.advice === "facts" ? "facts" : undefined,
  story: v.story === "all" ? "all" : undefined,
}));
