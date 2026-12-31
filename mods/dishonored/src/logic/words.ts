/** The game's text files (.int): sections in brackets, then name=value. In 16-bit letters or plain ones. */
export type Words = ReadonlyMap<string, string>;

export function readWords(file: ArrayBuffer): Words {
  const head = new Uint8Array(file, 0, Math.min(2, file.byteLength));
  const text = new TextDecoder(head[0] === 0xff && head[1] === 0xfe ? "utf-16le" : "windows-1252").decode(file);
  const words = new Map<string, string>();
  let section = "";
  for (const line of text.split(/\r?\n/)) {
    const title = /^\[(.+)\]\s*$/.exec(line);
    if (title) section = title[1]!;
    const pair = title ? null : /^([^=;]+)=(.*)$/.exec(line);
    if (pair) words.set(`${section}.${pair[1]!.trim()}`, pair[2]!.trim().replace(/^"(.*)"$/, "$1"));
  }
  return words;
}

/** What a power does at a level. The tips that follow in the game's text are left to its own journal. */
export function powerText(words: Words | undefined, id: string, level: number): string | undefined {
  const all = words?.get(`DisUISelectionType.${id}_${level}_Description`);
  return (
    all
      ?.split(/\\r|\\n/)[0]!
      .replace(/^\s*-\s*/, "")
      .trim() || undefined
  );
}
export const powerName = (words: Words | undefined, id: string) => words?.get(`DisUISelectionType.${id}`) || undefined;
/** A map as its loading screen calls it. */
export const mapName = (words: Words | undefined, map: string | undefined) => (map && words?.get(`MapNames.${map}`)) || undefined;
export const ammoName = (words: Words | undefined, key: string) => words?.get(`DisAmmoType.${key}`) || undefined;
export const ammoText = (words: Words | undefined, key: string) => words?.get(`DisAmmoType.${key}_Description`) || undefined;
