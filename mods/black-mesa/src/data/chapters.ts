/** Chapters and maps as in the game's campaigns/blackmesa.json, bms_english.txt and maplist.txt of 15 November 2026. */
export interface Chapter {
  /** 1 to 19, the game's own order. */
  number: number;
  name: string;
  /** Which of its maps this is, from 1. Missing for a map the game's own list leaves out. */
  part?: number;
  parts: number;
}

const NAMES = [
  "Black Mesa Inbound",
  "Anomalous Materials",
  "Unforeseen Consequences",
  "Office Complex",
  "We've Got Hostiles",
  "Blast Pit",
  "Power Up",
  "On a Rail",
  "Apprehension",
  "Residue Processing",
  "Questionable Ethics",
  "Surface Tension",
  "Forget About Freeman!",
  "Lambda Core",
  "Xen",
  "Gonarch's Lair",
  "Interloper",
  "Nihilanth",
  "End Game",
];

/** The first that fits wins. */
const PREFIXES: [string, number][] = [
  ["bm_c0a0", 1],
  ["bm_c1a0", 2],
  ["bm_c1a1", 3],
  ["bm_c1a2", 4],
  ["bm_c1a3", 5],
  ["bm_c1a4", 6],
  ["bm_c2a1", 7],
  ["bm_c2a2", 8],
  ["bm_c2a3", 9],
  // One building in two chapters: the letters after d are the labs.
  ["bm_c2a4e", 11],
  ["bm_c2a4f", 11],
  ["bm_c2a4g", 11],
  ["bm_c2a4h", 11],
  ["bm_c2a4", 10],
  ["bm_c2a5", 12],
  ["bm_c3a1", 13],
  ["bm_c3a2", 14],
  ["bm_c4a1", 15],
  ["bm_c4a2", 16],
  ["bm_c4a3", 17],
  ["bm_c4a4", 18],
  ["bm_c4a5", 19],
  ["bm_c5a1", 19],
];

/** What follows "bm_" in the names of the story's maps, in the order of maplist.txt. */
const MAPS = `
  c0a0a c0a0b c0a0c c1a0a c1a0b c1a1a c1a1b c1a1c c1a1d c1a1e c1a2a c1a2b c1a2c c1a3a c1a3b c1a3c c1a4a c1a4b c1a4c c1a4d c1a4e
  c2a1a c2a1b c2a2a c2a2b c2a2c c2a3a c2a3b c2a3c c2a4a c2a4b c2a4c c2a4e c2a4f c2a4g c2a4h
  c2a5a c2a5b c2a5c c2a5d c2a5e c2a5f c2a5g c2a5h c2a5i c3a1a c3a1b c3a2a c3a2b c3a2c c3a2d c3a2e c3a2f c3a2g c3a2h c3a2i
  c4a1a c4a1a1 c4a1b c4a1b1 c4a1c c4a1c1 c4a2a c4a2b c4a2c c4a3a c4a3a1 c4a3b c4a3b1 c4a3b2 c4a3c c4a3c1 c4a3d c4a4a c5a1a`
  .trim()
  .split(/\s+/)
  .map((m) => `bm_${m}`);

const numberOf = (map: string) => PREFIXES.find(([prefix]) => map.startsWith(prefix))?.[1];

/** Undefined for maps that are not part of the story: workshop campaigns, Blue Shift, multiplayer. */
export function chapterOf(map: string): Chapter | undefined {
  const number = numberOf(map);
  if (number === undefined) return undefined;
  const maps = MAPS.filter((m) => numberOf(m) === number);
  const at = maps.indexOf(map);
  return { number, name: NAMES[number - 1]!, part: at < 0 ? undefined : at + 1, parts: maps.length };
}
