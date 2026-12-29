import { createContext, useContext } from "react";
import type { Game } from "../game.ts";
import type { Goal } from "../logic/combos.ts";
import type { Build } from "../logic/rules.ts";

/** What every screen of a run needs. */
export interface RunView {
  game: Game;
  build: Build;
  /** Undefined without hints too: nothing may steer the player then. */
  goal: Goal | undefined;
  /** Whether the player asked for advice. Without, a screen shows only what the game shows itself. */
  hints: boolean;
  /** The strip stands below the screen, so there is less height. */
  strip: boolean;
}
export const RunContext = createContext<RunView | null>(null);
export function useRunView(): RunView {
  const view = useContext(RunContext);
  if (!view) throw new Error("no run");
  return view;
}
