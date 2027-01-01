/** Where things are on the game's sheets, in pixels: x, y, width, height. Measured on the Steam version's own files. */
type Rect = readonly [number, number, number, number];
const many = (n: number, name: (i: number) => string, rect: (i: number) => Rect) => Object.fromEntries(Array.from({ length: n }, (_, i) => [name(i), rect(i)]));

/** Aeons take the party's places 8 to 17, in the order of their sheet. */
const orb = (x: number, y: number): Rect => [x, y, 54, 54];
const ROWS = [5, 76, 150];
const bar = (name: string, y: number) => ({ [`bar:${name}:l`]: [0, y, 560, 66] as Rect, [`bar:${name}:r`]: [560, y, 548, 66] as Rect });

export const SPRITES: Readonly<Record<string, Readonly<Record<string, Rect>>>> = {
  bars: {
    ...bar("bright", 172),
    ...bar("dark", 344),
    ...bar("darker", 516),
    ...many(
      11,
      (i) => `panel:${i}`,
      (i) => [1120, Math.round(i * 74.8), 476, 62],
    ),
  },
  icon: {
    ...many(
      45,
      (i) => `icon:${i}`,
      (i) => [(i % 17) * 60 + 1, ROWS[Math.floor(i / 17)]!, 60, 64],
    ),
    "orb:fire": orb(3, 155),
    "orb:thunder": orb(63, 155),
    "orb:ice": orb(303, 155),
    "orb:holy": orb(362, 155),
    "orb:water": orb(903, 84),
  },
  battle: {
    ...many(
      8,
      (i) => `turn:${i}`,
      (i) => [768 + (i % 2) * 128, (i >> 1) * 96, 120, 78],
    ),
    "turn:masked": [768, 672, 120, 78],
    "turn:cid": [896, 576, 120, 78],
    pointer: [706, 648, 56, 47],
  },
  faces: many(
    7,
    (i) => `face:${i}`,
    (i) => [(i % 4) * 200, (i >> 2) * 200, 200, 200],
  ),
  aeons: many(
    10,
    (i) => `face:${i + 8}`,
    (i) => [(i % 5) * 200, Math.floor(i / 5) * 200, 200, 200],
  ),
};
