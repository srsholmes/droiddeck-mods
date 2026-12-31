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
  advice: Advice;
  art: ArtPlan;
  /** The log the mod writes, in the game's folder. */
  log?: string;
  /** What to do when that log never appears: the usual reason the mod did not start. */
  noLog?: string;
}

/** S: take it nearly always, A: strong, B: fine, C: weak, D: leave it. */
export type Tier = "S" | "A" | "B" | "C" | "D";
export interface Rating {
  tier: Tier;
  /** What it does for the player, one short line. */
  why: string;
  /** Aspects that make more or less of it than most. */
  aspects?: Record<string, Tier>;
}
/** One coherent way to play an Aspect. */
export interface Guide {
  weaponId: string;
  aspectId: string;
  /** The Aspect a weapon starts with. It also counts while the game names none. */
  base?: boolean;
  why: string;
  /** Boons, most important first, at most one for a slot. */
  want: string[];
  /** Duo and Legendary boons that `want` opens, best first. */
  goals: string[];
  /** Hammer upgrades, best first. */
  hammers: string[];
  /** What gains most from a Pom. */
  poms: string[];
  /** What harms this Aspect. */
  avoid: string[];
}
/** What players of the game agree on, by the game's own ids. Nothing in it is needed: what it does not know gets no verdict. */
export interface Advice {
  /** Boons, hammers, Hexes and gifts of the characters met on the way. */
  ratings: Record<string, Rating>;
  guides: Guide[];
  /** Curses of Chaos that no blessing makes up for, such as losing life with every Attack. */
  harsh?: string[];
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
