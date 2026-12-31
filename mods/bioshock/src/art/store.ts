import { createShelf, rgbaToUrl, unpack } from "@mods/art";
import { decoded, type Flash, openFlash, openSource, type Sheet, type Source, toTrueType } from "@mods/bioshock-files";
import { type Box, boxOf } from "../logic/map.ts";
import { lie, type Piece, PIECES } from "./pieces.ts";

/**
 * The game's own pictures, map drawings and lettering, read from the player's install when a screen first shows them.
 * Nothing of them is in this package. Everything may be missing: each screen reads well without.
 */
export const SAMPLE = "ContentBaked/pc/FlashMovies/FILE.swf";
type File = "sharedlibrary" | "mapsPC" | "fonts";

/** The names the page's style knows them by, and theirs in the game. */
const LETTERING = { "Rapture Title": "Anastasia", "Rapture Sign": "LHF Bell Boy" } as const;
/** What the game fills its rooms with; one room has a colour of its own. A drawing also has the marks for goals, in others. */
const FLOOR: ReadonlySet<string> = new Set(["rgb(255 218 166)", "rgb(198 168 125)"]);
/** Speakers without a portrait have the place of one from before the remaster, where something else is now. */
const SMALLEST_FACE = 150;
/** A sheet is 1 to 4 MB, and the icons lie on two of them. */
const SHEETS = 3;

/** A room as the game draws it. All rooms of a level fit together as they are. */
export interface Room {
  paths: string[];
  box: Box;
}

export function createArt() {
  let address: string | undefined;
  const open = new Map<File, Promise<{ flash: Flash; source: Source; names: Map<string, string> }>>();
  /** Files that could not be opened. Not tried again for every single picture, only in again(). */
  const failed = new Set<File>();
  let idle: ReturnType<typeof setTimeout> | undefined;
  const sheets = new Map<number, Promise<Uint8Array>>();

  function opened(file: File) {
    let p = open.get(file);
    if (!p) {
      p = openSource(address!.replace("FILE", file)).then(async (source) => {
        const flash = await openFlash(source).finally(() => source.close());
        // the game does not care about large and small letters in names
        return { flash, source, names: new Map([...flash.names.keys()].map((n) => [n.toLowerCase(), n])) };
      });
      open.set(file, p);
      p.catch(() => failed.add(file));
    }
    return p;
  }
  function packed(source: Source, sheet: Sheet) {
    let p = sheets.get(sheet.id);
    sheets.delete(sheet.id); // the last one used is the last one to go
    if (!p) {
      clearTimeout(idle);
      p = source.read(sheet.at, sheet.length).then((bytes) => {
        if (bytes.length < sheet.length) throw new Error("the file is cut off");
        return bytes;
      });
      const rest = () => (idle = setTimeout(() => source.close(), 5000)); // a file handed over as a whole is a stream left open
      p.then(rest, rest);
      p.catch(() => sheets.delete(sheet.id));
    }
    sheets.set(sheet.id, p);
    if (sheets.size > SHEETS) sheets.delete(sheets.keys().next().value!);
    return p;
  }

  const ready = () => address !== undefined;
  /** "piece:tab" is a frame, "Pistol" the picture with that name in the game, "face:At" a speaker's, "lettering" its fonts. */
  const pictures = createShelf<string>({
    ready,
    async make(key) {
      if (key === "lettering") {
        const { flash } = await opened("fonts");
        for (const [name, own] of Object.entries(LETTERING)) {
          const font = flash.fonts.get(own);
          if (font) document.fonts.add(await new FontFace(name, toTrueType(font).slice().buffer).load());
        }
        return "read";
      }
      const { flash, source, names } = await opened("sharedlibrary");
      if (key.startsWith("piece:")) {
        const piece = PIECES[key.slice(6) as Piece];
        const [id, x, y, width, height] = piece.at;
        const sheet = flash.sheets.get(id);
        if (!sheet || x + width > sheet.width || y + height > sheet.height) throw new Error("the pictures are not those of this version");
        const points = unpack({ ...sheet, data: await packed(source, sheet) }, { x, y, width, height });
        const look = { type: "image/webp", quality: 0.92 } as const;
        return decoded(await ("lying" in piece ? rgbaToUrl(lie(points, width, height), height, width, look) : rgbaToUrl(points, width, height, look)));
      }
      const face = key.startsWith("face:");
      const name = face ? key.slice(5) : key;
      const cut = flash.picture(names.get(name.toLowerCase()) ?? name);
      if (!cut || (face && cut.width < SMALLEST_FACE)) return undefined;
      return decoded(await rgbaToUrl(unpack({ ...cut.sheet, data: await packed(source, cut.sheet) }, cut), cut.width, cut.height));
    },
  });
  const rooms = createShelf<Room>({
    ready,
    async make(name) {
      const { flash, names } = await opened("mapsPC");
      const paths = flash.drawing(names.get(name.toLowerCase()) ?? name).flatMap(({ colour, d }) => (FLOOR.has(colour) ? [d] : []));
      const box = boxOf(paths);
      return box && { paths, box };
    },
  });
  return {
    pictures,
    rooms,
    again() {
      for (const file of failed) open.delete(file);
      failed.clear();
      pictures.again();
      rooms.again();
    },
    /** The address SAMPLE has on this page. */
    from(sample: string) {
      if (address === sample) return;
      address = sample;
      this.again();
    },
  };
}
