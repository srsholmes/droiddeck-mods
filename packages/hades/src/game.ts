import type { ArtPlan } from "./art/plan.ts";

/** What differs between the two games. Each mod fills one in; the shared code asks for nothing else. */
export interface Game {
  id: "hades" | "hades2";
  name: string;
  /** Where the player is between runs. */
  home: string;
  /** Slot id to the word on the page, in the order they are shown. */
  slots: Record<string, string>;
  /** What stands with the health on the game's screen, for the choice where to show it: "Health, Magick". */
  healthWords: string;
  bosses: readonly BossGuide[];
  combos: readonly Combo[];
  art: ArtPlan;
  /** The log the mod writes, in the game's folder. */
  log?: string;
  /** What to do when that log never appears: the usual reason the mod did not start. */
  noLog?: string;
}

/** A recommended way to a Duo or Legendary boon with one weapon. */
export interface Combo {
  weapon: string;
  weaponId: string;
  aspect: string | null;
  aspectId: string | null;
  goal: string;
  why: string;
  get: string[];
  also: string[];
  /** "guide": a published guide names it. "inferred": ours, from boons a guide names. */
  basis: string;
  source: string;
}

export interface Move {
  name: string;
  advice: string;
}
export interface Phase {
  title: string;
  advice: string;
  moves: Move[];
}
/** Health and marks are the base values from the game's scripts; in a fight the live values are used. */
export interface BossGuide {
  /** The game's enemy id. */
  id: string;
  name: string;
  /** Where the fight is, as the game's region id. */
  biome: string;
  maxHp: number;
  marks: number[];
  /** One per stretch between marks, or empty when nobody has checked tips yet. */
  phases: Phase[];
}
/** A boss whose tips still have to be written. */
export const untested = (id: string, name: string, biome: string, maxHp: number, marks: number[]): BossGuide => ({
  id,
  name,
  biome,
  maxHp,
  marks,
  phases: [],
});
