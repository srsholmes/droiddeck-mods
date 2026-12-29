import { createPlaces } from "@mods/kit/react";
import { createContext, useContext } from "react";
import type { Part } from "./protocol.ts";

/**
 * The parts of the game's own display that this page shows too, and where the player wants each. All start on both screens.
 * Health is health, armour and Death Defiances with the Magick or Call beside them: in the game they sit together.
 */
export const displayPlaces = (gameId: string) =>
  createPlaces<Part>(`${gameId}.places`, {
    money: ["both", "top", "bottom"],
    boons: ["both", "top", "bottom"],
    health: ["both", "top", "bottom"],
  });
export type DisplayPlaces = ReturnType<typeof displayPlaces>;

export interface Display {
  /** Undefined outside the app, such as in a test of one screen: then everything is shown. */
  places?: DisplayPlaces;
  /** What this page draws. */
  shows: Record<Part, boolean>;
  /** What the player wants to see only here. */
  onlyHere: Record<Part, boolean>;
  /** Wanted only here, but the game has not hidden it. */
  refused: Part[];
}
export const DisplayContext = createContext<Display>({
  shows: { money: true, boons: true, health: true },
  onlyHere: { money: false, boons: false, health: false },
  refused: [],
});
export const useDisplay = () => useContext(DisplayContext);
