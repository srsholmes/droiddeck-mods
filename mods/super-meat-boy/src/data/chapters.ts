/** The seven chapters by their short names, in the game's order. Sizes: the game's own totals make 417 things. */
export interface Chapter {
  number: number;
  name: string;
  /** Levels in each of the two worlds. */
  size: number;
  bandages: number;
  warpZones: number;
  /** Levels of the light world to beat before the boss lets the player in. */
  bossNeeds?: number;
}

const usual = { size: 20, bandages: 20, warpZones: 4, bossNeeds: 17 };
export const CHAPTERS: readonly Chapter[] = [
  { number: 1, name: "Forest", ...usual },
  { number: 2, name: "Hospital", ...usual },
  { number: 3, name: "Salt Factory", ...usual },
  { number: 4, name: "Hell", ...usual },
  { number: 5, name: "Rapture", ...usual },
  { number: 6, name: "The End", size: 5, bandages: 0, warpZones: 0, bossNeeds: 5 },
  { number: 7, name: "Cotton Alley", size: 20, bandages: 0, warpZones: 0 },
];
export const chapterOf = (number: number): Chapter | undefined => CHAPTERS[number - 1];
