import { createShelf, rgbaToUrl, unpack, type Region } from "@mods/art";
import { decoded, openFlash, openSource, toTrueType, type Cut, type Flash, type Source } from "@mods/bioshock-files";
import { mapFile, roomOf, type Room, type Rooms } from "../logic/rooms.ts";
import { nineOf } from "./frame.ts";

/**
 * The game's own pictures, lettering and maps, read from the player's install when a screen first shows them. Nothing of
 * them is in this package. Everything may be missing: each screen reads well without.
 */
const FOLDER = "ContentBaked/pc/FlashMovies";
/** Where all of them are: the store puts another name in the last place. */
export const SAMPLE = `${FOLDER}/FILE.swf`;
/** The names the fonts have in the game, and here. main.css has what stands in for them. */
const LETTERS = { "LHF Bell Boy": "Rapture Display", "Century Gothic": "Rapture Text" } as const;

export interface Pictures {
  read(cut: Cut, part?: Region): Promise<Uint8ClampedArray<ArrayBuffer>>;
}
/** Points of a picture, or of a part of it: only the rows of the sheet it lies on are read. */
export async function readCut(source: Source, { sheet, x, y, width, height }: Cut, part: Region = { x: 0, y: 0, width, height }) {
  const pitch = Math.ceil(sheet.width / 4) * (sheet.format === "bc1" ? 8 : 16);
  const [left, top] = [x + part.x, y + part.y];
  const first = top >> 2;
  const rows = ((top + part.height - 1) >> 2) - first + 1;
  const data = await source.read(sheet.at + first * pitch, rows * pitch);
  return unpack({ format: sheet.format, data, width: sheet.width, height: rows * 4 }, { ...part, x: left, y: top - first * 4 });
}
/** All rooms of a map. Each has a lit twin, HL_ and its name, which other drawings do not have. */
export function roomsOf(flash: Pick<Flash, "names" | "drawing">): Rooms {
  const rooms = new Map<string, Room>();
  for (const name of flash.names.keys()) {
    if (/^HL_|Marker$|Holder$|^Icon_/i.test(name)) continue;
    const room = roomOf(flash.drawing(name));
    if (room) rooms.set(name.toLowerCase(), room);
  }
  return rooms;
}

export function createArt(open: (url: string) => Promise<Source> = openSource) {
  let address: string | undefined;
  let library: Promise<{ source: Source; flash: Flash }> | undefined;
  const maps = new Map<string, Rooms>();
  let letters = false;

  async function opened(file: string) {
    const source = await open(address!.replace("FILE.swf", file));
    try {
      return { source, flash: await openFlash(source) };
    } catch (e) {
      source.close();
      throw e;
    }
  }
  function pictures() {
    if (!library) {
      const p = opened("sharedlibrary.swf");
      library = p;
      p.catch(() => library === p && (library = undefined)); // so that shelf.again() reads it once more
    }
    return library;
  }
  const shelf = createShelf<string>({
    ready: () => address !== undefined,
    async make(key) {
      const [kind, name] = key.split(":") as [string, string];
      if (kind === "map") {
        const { source, flash } = await opened(mapFile(name));
        maps.set(name, roomsOf(flash));
        source.close();
        return "read";
      }
      if (kind === "letters") {
        const { source, flash } = await opened("fonts.swf");
        source.close();
        for (const [theirs, ours] of Object.entries(LETTERS)) {
          const bytes = flash.fonts.get(theirs);
          if (!bytes) throw new Error(`the lettering ${theirs} is not there`);
          document.fonts.add(await new FontFace(ours, toTrueType(bytes) as Uint8Array<ArrayBuffer>).load());
        }
        letters = true;
        return "read";
      }
      const { source, flash } = await pictures();
      const cut = flash.picture(name);
      if (!cut) return undefined;
      if (kind === "frame") return nineOf(cut, (part) => readCut(source, cut, part));
      return decoded(await rgbaToUrl(await readCut(source, cut), cut.width, cut.height, { type: "image/webp", quality: 0.92 }));
    },
  });
  return {
    shelf,
    rooms: (level: string) => maps.get(level),
    letters: () => letters,
    /** The address SAMPLE has on this page. */
    from(sample: string) {
      if (address === sample) return;
      address = sample;
      shelf.again();
    },
  };
}
