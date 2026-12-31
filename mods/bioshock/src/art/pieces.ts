/** Where the frames lie on the picture sheets of sharedlibrary.swf: sheet, left, top, width, height. They have no names of their own. */
export const PIECES = {
  belt: { at: [4, 742, 1301, 888, 258] },
  plate: { at: [4, 735, 1557, 895, 195] },
  /** Stands upright in the game. */
  tube: { at: [49, 728, 470, 54, 570], lying: true },
  tab: { at: [292, 10, 15, 387, 137] },
  "tab-lit": { at: [292, 8, 167, 387, 137] },
  knob: { at: [292, 623, 492, 139, 140] },
  "knob-lit": { at: [292, 782, 492, 139, 140] },
  paper: { at: [1279, 385, 858, 1663, 1190] },
  photo: { at: [1514, 28, 2, 200, 259] },
  "frame-lit": { at: [1535, 0, 1317, 1024, 583] },
  skyline: { at: [1557, 0, 306, 1024, 718] },
} as const satisfies Record<string, { at: readonly [sheet: number, x: number, y: number, width: number, height: number]; lying?: boolean }>;
export type Piece = keyof typeof PIECES;

/** A picture turned a quarter to the right, so that its top is on the right. */
export function lie(rgba: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray<ArrayBuffer> {
  const [from, to] = [new Uint32Array(rgba.buffer, rgba.byteOffset, width * height), new Uint32Array(width * height)];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) to[x * height + (height - 1 - y)] = from[y * width + x]!;
  return new Uint8ClampedArray(to.buffer);
}
