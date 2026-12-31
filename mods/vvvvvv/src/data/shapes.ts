/** Small pictures of our own, for when the game's cannot be read: rows of points, "#" is filled. */
const person = [
  "  ######  ",
  " ######## ",
  " ## ## ## ",
  " ######## ",
  " ######## ",
  "  ######  ",
  "    ##    ",
  " ######## ",
  "##########",
  "# ###### #",
  "# ###### #",
  "  ######  ",
  "  ######  ",
  "  ##  ##  ",
  "  ##  ##  ",
  "  ##  ##  ",
  " ###  ### ",
];
const coin = ["  ####  ", " ##  ## ", "##    ##", "#  ##  #", "#  ##  #", "##    ##", " ##  ## ", "  ####  "];
const clock = ["  ####  ", " #  # # ", "#   #  #", "#   #  #", "#   ####", "#      #", " #    # ", "  ####  "];

/** The game's sprites the page uses: number in sprites.png (12 in a row, 32 points each), the part with something in it, our own. */
export const SPRITES = {
  happy: { number: 0, box: [7, 2, 10, 21], own: person },
  sad: { number: 12, box: [7, 2, 10, 21], own: person },
  /** Only the head, for the map. */
  head: { number: 0, box: [7, 2, 10, 9], own: person.slice(0, 6) },
  sadHead: { number: 12, box: [7, 2, 10, 9], own: person.slice(0, 6) },
  trinket: { number: 22, box: [0, 0, 16, 16], own: coin },
  clock: { number: 50, box: [0, 0, 17, 17], own: clock },
} as const satisfies Record<string, { number: number; box: readonly [number, number, number, number]; own: readonly string[] }>;
export type SpriteName = keyof typeof SPRITES;
