import { SPRITES, type SpriteName } from "../data/shapes.ts";
import type { Picture } from "./files.ts";

const FRAME = 32;
const PER_ROW = 12;

/** A sprite as rows of points, "#" where it is filled: the game's when it is there, else our own. */
export function spritePoints(name: SpriteName, sheet?: Picture): readonly string[] {
  const { number, box, own } = SPRITES[name];
  const [bx, by, w, h] = box;
  if (!sheet) {
    const times = Math.max(1, Math.floor(w / own[0]!.length)); // as large as the game's
    return own.flatMap((row) => Array<string>(times).fill([...row].map((c) => c.repeat(times)).join("")));
  }
  const [x0, y0] = [(number % PER_ROW) * FRAME + bx, Math.floor(number / PER_ROW) * FRAME + by];
  const { data, width } = sheet.data;
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => ((data[4 * ((y0 + y) * width + x0 + x) + 3] ?? 0) > 127 ? "#" : " ")).join(""),
  );
}
