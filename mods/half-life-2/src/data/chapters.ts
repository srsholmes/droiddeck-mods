/**
 * Which chapter a map belongs to. Source: the table in server.dll that names save games (first match wins).
 * Paintings: the menu background the game itself uses for that part. Chapter names are read from the game.
 */
export interface Chapter {
  /** As in the game's text file: HL2_Chapter<key>_Title. */
  key: string;
  /** Which of the seven menu paintings fits. */
  painting: number;
}

const PREFIXES: [string, string][] = [
  ["intro", "1"],
  ["d1_trainstation_05", "2"],
  ["d1_trainstation_06", "2"],
  ["d1_trainstation_", "1"],
  ["d1_canals_06", "4"],
  ["d1_canals_07", "4"],
  ["d1_canals_08", "4"],
  ["d1_canals_09", "4"],
  ["d1_canals_1", "4"],
  ["d1_canals_0", "3"],
  ["d1_eli_", "5"],
  ["d1_town_", "6"],
  ["d2_coast_09", "8"],
  ["d2_coast_1", "8"],
  ["d2_prison_01", "8"],
  ["d2_coast_", "7"],
  ["d2_prison_06", "9a"],
  ["d2_prison_07", "9a"],
  ["d2_prison_08", "9a"],
  ["d2_prison_", "9"],
  ["d3_c17_01", "9a"],
  ["d3_c17_09", "11"],
  ["d3_c17_1", "11"],
  ["d3_c17_", "10"],
  ["d3_citadel_", "12"],
  ["d3_breen_", "13"],
  ["credits", "14"],
];

const PAINTING: Record<string, number> = {
  "1": 1,
  "2": 1,
  "3": 2,
  "4": 2,
  "5": 2,
  "6": 3,
  "7": 4,
  "8": 4,
  "9": 5,
  "9a": 5,
  "10": 6,
  "11": 6,
  "12": 7,
  "13": 7,
  "14": 7,
};

/** Undefined for maps that are not part of Half-Life 2 itself, such as the Episodes and Lost Coast. */
export function chapterOf(map: string): Chapter | undefined {
  const key = PREFIXES.find(([prefix]) => map.startsWith(prefix))?.[1];
  return key ? { key, painting: PAINTING[key] ?? 1 } : undefined;
}

/** The menu runs one of its own maps behind it. */
export const isMenuMap = (map: string) => map.startsWith("background");
