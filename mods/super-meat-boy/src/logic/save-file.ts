import type { Progress } from "./save.ts";

/** Where the game keeps the save, from its folder. */
export const SAVE = "UserData/savegame.dat";
const SIZE = 7336;
const MARK = 0x53463031; // "10FS"
const NEVER = 1e8;

/**
 * The player's save file, for when the helper cannot read the game: flags, open chapters, deaths, 600; ten chapters and 600
 * levels of 12 bytes. Some versions put "10FS" before it. Undefined when it is anything else, such as half written.
 */
export function readSave(file: ArrayBuffer): Progress | undefined {
  const marked = file.byteLength === SIZE + 4 && new DataView(file).getUint32(0, true) === MARK;
  if (file.byteLength !== SIZE && !marked) return undefined;
  const data = new DataView(file, marked ? 4 : 0);
  const u32 = (at: number) => data.getUint32(at, true);
  if (u32(12) !== 600 || u32(8) > 1e8) return undefined;
  const chapters = Array.from({ length: 7 }, (_, i) => {
    const at = 16 + 12 * (i + 1);
    const [light, dark, bandages, warpLevels] = [0, 1, 2, 3].map((n) => data.getUint8(at + n)) as [number, number, number, number];
    return { light, dark, bandages, warpLevels, flags: data.getUint16(at + 4, true), warps: data.getUint8(at + 6) };
  });
  if (chapters.some((c) => c.light > 20 || c.dark > 20 || c.bandages > 20 || c.warpLevels > 12 || c.warps > 4)) return undefined;
  const levels: Progress["levels"] = [];
  let zeros = 0;
  for (let id = 0; id < 313; id++) {
    const time = data.getFloat32(136 + 12 * id, true);
    const flags = u32(140 + 12 * id);
    if (!(time >= 0 && time <= NEVER) || flags > 0xffff) return undefined;
    if (time === 0) zeros++;
    if (time > 0 && time < NEVER) levels.push([id, flags, time]);
    else if (flags) levels.push([id, flags]);
  }
  if (zeros > 3) return undefined; // an empty table; three records belong to no level
  return { deaths: u32(8), open: u32(4) & 0x7f, chapters, levels };
}
