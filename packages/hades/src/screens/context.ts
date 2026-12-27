import { createContext, useContext } from "react";
import type { Game } from "../game.ts";
import type { Goal } from "../logic/combos.ts";
import type { Build } from "../logic/rules.ts";

/** What every screen of a run needs. */
export interface RunView {
  game: Game;
  build: Build;
  goal: Goal | undefined;
}
export const RunContext = createContext<RunView | null>(null);
export function useRunView(): RunView {
  const view = useContext(RunContext);
  if (!view) throw new Error("no run");
  return view;
}
