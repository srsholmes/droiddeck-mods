import { part, type Parts } from "./bundle.ts";
import { readGif, type Sheet } from "./gif.ts";
import { cut, readFrames, type Frame } from "./sprites.ts";

export interface Piece {
  width: number;
  height: number;
  rgba: Uint8ClampedArray<ArrayBuffer>;
}

/** Characters in the order of the game's own pictures; the number is the bit the game knows them by. */
const WHO = [1, 2, 4, 8, 16];

/**
 * The letters and pictures the page shows, cut from the player's own game: "A" to "Z", "0" to "9", "act1" to "act3", "ring",
 * "giant", "post", "sign", "emerald0" to "emerald6", "emerald" (an empty place), "head1" and "continue1" for each character.
 * What can't be read is left out; the page has a plain drawing for everything.
 */
export function readPieces(parts: Parts): Map<string, Piece> {
  const found = new Map<string, Piece>();
  const from = (sheetFile: string, framesFile: string, take: (pick: (name: string, animation: number, frame: number) => void) => void) => {
    let sheet: Sheet;
    let frames: Frame[][];
    try {
      [sheet, frames] = [readGif(part(parts, sheetFile)), readFrames(part(parts, framesFile))];
    } catch {
      return;
    }
    take((name, animation, frame) => {
      const f = frames[animation]?.[frame];
      try {
        if (f) found.set(name, { width: f.width, height: f.height, rgba: cut(sheet, f) });
      } catch {
        // this one is drawn plainly
      }
    });
  };
  from("display.gif", "title.bin", (pick) => {
    for (let i = 0; i < 26; i++) pick(String.fromCharCode(65 + i), 1, i);
    for (let i = 0; i < 3; i++) pick(`act${i + 1}`, 3, i);
  });
  from("display.gif", "hud.bin", (pick) => {
    for (let i = 0; i < 10; i++) pick(String(i), 1, i);
  });
  from("items.gif", "ring.bin", (pick) => {
    pick("ring", 0, 0);
    pick("giant", 1, 0);
  });
  from("objects.gif", "post.bin", (pick) => pick("post", 0, 1));
  from("objects2.gif", "sign.bin", (pick) => pick("sign", 5, 0));
  from("emeralds.gif", "results.bin", (pick) => {
    for (let i = 0; i < 7; i++) pick(`emerald${i}`, 7, i);
    pick("emerald", 7, 7);
  });
  from("select.gif", "select.bin", (pick) =>
    WHO.forEach((who, i) => {
      pick(`head${who}`, 19, i);
      pick(`continue${who}`, 21, i);
    }),
  );
  return found;
}
