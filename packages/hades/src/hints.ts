import { createSettings } from "@mods/kit/react";
import { createContext, useContext } from "react";

/**
 * The player's one choice: advice, or only what the game itself shows. On at first, as most who play these games look such things up. Hints are the combo to aim for,
 * reasons and picks for doors and offers, what the next boss is, and in a fight its exact health and when it changes.
 */
export const hintSettings = (gameId: string) => createSettings(`${gameId}.settings`, { hints: true });
export type HintSettings = ReturnType<typeof hintSettings>;

export interface Hints {
  hints: boolean;
  change: (hints: boolean) => void;
}
export const HintsContext = createContext<Hints>({ hints: true, change: () => {} });
export const useHints = () => useContext(HintsContext);
