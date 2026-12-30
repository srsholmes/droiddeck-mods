/** What a chapter file says about one level. */
export interface LevelFacts {
  name?: string;
  /** Under this many seconds is an A+. */
  par?: number;
  /** The warp zone that is found in it, from 1. */
  warp?: number;
}
const LEVEL = /^(normlevel|altlevel)$/;

/**
 * The light and dark levels of one of the game's .chapter files, by record number: blocks such as
 * `normlevel { name = "..."; par = 9.5; id = 3; }`. Levels of warp zones have only placeholders for a name and a time there.
 */
export function readChapterFile(text: string): Map<number, LevelFacts> {
  const levels = new Map<number, LevelFacts>();
  for (const [, block = "", body = ""] of text.replace(/[\r\n\t"]/g, "").matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    if (!LEVEL.test(block.trim())) continue;
    const values = new Map(
      body.split(";").flatMap((line) => (line.includes("=") ? [[line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1).trim()]] : [])) as [
        string,
        string,
      ][],
    );
    const number = (key: string) => (values.get(key) ? Number(values.get(key)) : Number.NaN);
    const [id, par, warp] = [number("id"), number("par"), number("warpid")];
    if (!Number.isInteger(id) || id < 0 || id >= 600) continue;
    levels.set(id, { name: values.get("name") || undefined, par: par > 0 ? par : undefined, warp: warp >= 1 && warp <= 4 ? warp : undefined });
  }
  return levels;
}
